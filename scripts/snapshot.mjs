// Writes src/data/releases.json: PyxForge's published GitHub Releases, normalized. The pages are
// built from it, and the Worker answers from it when GitHub cannot be reached.
//
//   node scripts/snapshot.mjs            # GITHUB_TOKEN or GH_TOKEN raises the rate limit
//   node scripts/snapshot.mjs --offline  # keep the existing file (fails if there is none)
//
// If GitHub fails, the existing snapshot is kept and the build goes on with it; with no
// snapshot at all the build stops, because the site never shows invented releases.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { changelogSection, normalizeRelease, sortReleases, validateRelease, SOURCE_REPO } from '../src/lib/releases.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'src/data/releases.json');
const api = process.env.GITHUB_API_URL || 'https://api.github.com';
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';

async function existing() {
  try {
    return JSON.parse(await readFile(out, 'utf8'));
  } catch {
    return null;
  }
}

const headers = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'pyxforge-distribution-build',
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
};

// The commit a tag points to (GitHub dereferences annotated tags here). Best effort: a release
// without it is still listed and validated.
async function commitOf(tag) {
  try {
    const res = await fetch(`${api}/repos/${SOURCE_REPO}/commits/${encodeURIComponent(tag)}`, { headers });
    if (!res.ok) return undefined;
    const sha = (await res.json()).sha;
    return /^[0-9a-f]{40}$/.test(sha) ? sha : undefined;
  } catch {
    return undefined;
  }
}

// What changed, from the application's own changelog: as it reads on main, where a line may have been put
// right since the release, or else as it was at the tag. Best effort as well: without it the site shows
// the release notes.
async function changelogOf(r) {
  for (const ref of ['main', r.tag]) {
    try {
      const res = await fetch(`https://raw.githubusercontent.com/${SOURCE_REPO}/${encodeURIComponent(ref)}/CHANGELOG.md`, { headers: { 'User-Agent': headers['User-Agent'] } });
      const section = res.ok && changelogSection(await res.text(), r.version);
      if (section) return section;
    } catch {
      // Then the next one.
    }
  }
  return undefined;
}

async function fetchAll() {
  const all = [];
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(`${api}/repos/${SOURCE_REPO}/releases?per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`GitHub answered ${res.status} ${res.statusText} (rate limit left: ${res.headers.get('x-ratelimit-remaining') ?? '?'})`);
    const batch = await res.json();
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

const prev = await existing();
if (process.argv.includes('--offline')) {
  if (!prev) throw new Error(`${out} does not exist; run without --offline once`);
  console.log(`snapshot: kept ${prev.releases.length} releases from ${prev.generatedAt}`);
  process.exit(0);
}

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'pyxforge-distribution-build' }, redirect: 'follow' });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.text();
}

// Every release is checked against its own SHA256SUMS files before the site may recommend it.
async function validate(r) {
  const sums = {};
  try {
    for (const a of r.assets.filter((x) => x.kind === 'checksums')) sums[a.name] = await fetchText(a.url);
  } catch (e) {
    return { ...r, verified: false, issues: [`checksum list could not be read: ${e.message}`] };
  }
  const issues = validateRelease(r, sums);
  const [commit, changelog] = await Promise.all([commitOf(r.tag), changelogOf(r)]);
  return { ...r, verified: issues.length === 0, issues, ...(commit ? { commit } : {}), ...(changelog ? { changelog } : {}) };
}

const strict = process.argv.includes('--strict');
try {
  const raw = await fetchAll();
  const releases = [];
  for (const r of sortReleases(raw.map(normalizeRelease).filter(Boolean))) releases.push(await validate(r));
  for (const r of releases) console.log(`  ${r.verified ? 'verified  ' : 'NOT READY '} ${r.tag} [${r.channel}]${r.issues.length ? ': ' + r.issues.join('; ') : ''}`);
  // Download counters change all the time; they alone are not a reason to commit and redeploy.
  const sig = (rs) => JSON.stringify(rs, (k, v) => (k === 'downloads' ? undefined : v));
  const same = prev && sig(prev.releases) === sig(releases);
  const snap = same ? prev : { repo: SOURCE_REPO, generatedAt: new Date().toISOString(), releases };
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(snap, null, 2) + '\n');
  console.log(`snapshot: ${releases.length} releases${same ? ' (unchanged)' : ''}`);
  const bad = releases.filter((r) => !r.verified);
  if (strict && bad.length) {
    console.error(`snapshot: ${bad.length} release(s) failed validation and are not advertised: ${bad.map((r) => r.tag).join(', ')}`);
    process.exit(2);
  }
} catch (err) {
  if (!prev) {
    console.error(`snapshot: ${err.message}, and there is no earlier snapshot to fall back on`);
    process.exit(1);
  }
  console.warn(`snapshot: ${err.message}; keeping the snapshot from ${prev.generatedAt}`);
}
