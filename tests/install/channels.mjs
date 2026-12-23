// Prints the newest published version of one channel, or nothing when it has none. The install
// jobs in CI use it to know what must work and what must fail, whatever is released.
//
//   node tests/install/channels.mjs stable|beta|dev
import { normalizeRelease, sortReleases, SOURCE_REPO } from '../../src/lib/releases.ts';

const token = process.env.GITHUB_TOKEN;
const res = await fetch(`https://api.github.com/repos/${SOURCE_REPO}/releases?per_page=100`, {
  headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'pyxforge-distribution-ci', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
});
if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
const releases = sortReleases((await res.json()).map(normalizeRelease).filter(Boolean));
console.log(releases.find((r) => r.channel === process.argv[2])?.version ?? '');
