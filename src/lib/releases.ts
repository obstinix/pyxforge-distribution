// Release model shared by the Worker API, the build-time snapshot and the pages.
// GitHub Releases of obstinix/PyxForge are the only source of truth: nothing here invents a
// release, a file or a checksum. Unknown files are kept and labelled "other".

export const SOURCE_REPO = 'obstinix/PyxForge';

export type Channel = 'stable' | 'beta' | 'dev';
export const CHANNELS: readonly Channel[] = ['stable', 'beta', 'dev'];

export type OS = 'windows' | 'linux' | 'macos' | 'any';
export type Arch = 'x64' | 'arm64' | 'any';

export type AssetKind =
  | 'installer' // PyxForge-Beta-Windows-x64.exe, PyxForge-Windows-x64.exe, PyxForge-Setup-<v>.exe
  | 'portable' // PyxForge-Beta-Windows-x64-Portable.zip, PyxForge-Portable-<v>.zip / -linux-x64.tar.gz
  | 'program' // PyxForge-<v>.exe (windowed app on its own)
  | 'cli' // pyxforge-<v>.com (console build)
  | 'msix' // PyxForge-<v>-x64.msix
  | 'deb' // PyxForge-<v>-linux-x64.deb
  | 'appimage' // PyxForge-<v>-linux-x64.AppImage
  | 'checksums' // SHA256SUMS*.txt
  | 'sbom' // *.spdx.json
  | 'other';

export interface Asset {
  name: string;
  url: string;
  size: number;
  sha256: string | null; // from GitHub's own asset digest; null when GitHub has none
  contentType: string;
  os: OS;
  arch: Arch;
  kind: AssetKind;
  format: string; // file extension shown to people: exe, zip, tar.gz, deb …
  label: string; // human description
  recommended: boolean; // the one file to offer first on its platform
  downloads: number;
  // Whether the release's SHA256SUMS lists this file (set by validation). Files that are not
  // listed still carry GitHub's own digest; the pages say which source vouches for each.
  listed?: boolean;
}

// Packages people install: each must be in the checksum list for the release to be advertised.
const PACKAGE_KINDS: AssetKind[] = ['installer', 'portable', 'msix', 'deb', 'appimage'];

export interface Release {
  tag: string;
  version: string;
  name: string;
  channel: Channel;
  prerelease: boolean;
  publishedAt: string; // ISO 8601
  url: string; // the GitHub release page
  notes: string; // Markdown, as published
  assets: Asset[];
  platforms: { os: OS; arch: Arch }[];
  checksumsFile: string | null; // name of the SHA256SUMS file, when attached
  // Set by validation (scripts/snapshot.mjs): every file is listed in the release's SHA256SUMS
  // with the digest GitHub reports. Only verified releases are recommended or offered as updates.
  verified: boolean;
  issues: string[];
  // The full commit SHA the tag points to, resolved by scripts/snapshot.mjs. Absent when GitHub
  // could not be asked; a tag can move, the commit cannot.
  commit?: string;
  // This version's section of the application's CHANGELOG.md at that tag, Markdown without its
  // heading. Added by scripts/snapshot.mjs; absent when the file has no such section.
  changelog?: string;
}

// ---- versions ------------------------------------------------------------------------------

export interface Semver {
  major: number;
  minor: number;
  patch: number;
  pre: string[]; // dot-separated identifiers after '-'
}

const SEMVER = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

export function parseVersion(v: string): Semver | null {
  const m = SEMVER.exec(v.trim());
  if (!m) return null;
  return { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ? m[4].split('.') : [] };
}

/** Semantic Versioning 2.0 precedence: negative when a < b. */
export function compareVersions(a: Semver, b: Semver): number {
  for (const k of ['major', 'minor', 'patch'] as const) if (a[k] !== b[k]) return a[k] - b[k];
  if (!a.pre.length || !b.pre.length) return (a.pre.length ? -1 : 0) + (b.pre.length ? 1 : 0);
  for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i++) {
    const x = a.pre[i];
    const y = b.pre[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const xn = /^\d+$/.test(x);
    const yn = /^\d+$/.test(y);
    if (xn && yn) {
      if (+x !== +y) return +x - +y;
    } else if (xn !== yn) {
      return xn ? -1 : 1;
    } else if (x !== y) {
      return x < y ? -1 : 1;
    }
  }
  return 0;
}

/**
 * The channel a release belongs to. A version without a pre-release suffix is stable unless
 * GitHub marks it a pre-release; -dev.* builds are development; every other suffix (alpha,
 * beta, rc …) is the public testing channel.
 */
export function channelOf(version: string, prerelease: boolean): Channel {
  const v = parseVersion(version);
  const first = v?.pre[0]?.toLowerCase() ?? '';
  if (first === 'dev' || first.startsWith('dev') || first === 'nightly') return 'dev';
  if (v && v.pre.length === 0 && !prerelease) return 'stable';
  return 'beta';
}

// ---- assets --------------------------------------------------------------------------------

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

interface Rule {
  re: (v: string) => RegExp;
  os: OS;
  arch: Arch;
  kind: AssetKind;
  format: string;
  label: string;
  recommended?: boolean;
}

// The names PyxForge's releases use. Since 3.1.0-beta.3 the Windows files carry no version: a beta
// is PyxForge-Beta-Windows-x64, a version without a pre-release suffix PyxForge-Windows-x64
// (docs/INSTALL.md in the application's repository). The versioned names are what the packaging
// tools write (tools/winpkg, tools/linuxpkg, tools/msixpkg) and what earlier releases carried.
const RULES: Rule[] = [
  { re: () => /^PyxForge-(?:Beta-)?Windows-x64\.exe$/, os: 'windows', arch: 'x64', kind: 'installer', format: 'exe', label: 'Installer for your user, no administrator rights', recommended: true },
  { re: () => /^PyxForge-(?:Beta-)?Windows-x64-Portable\.zip$/, os: 'windows', arch: 'x64', kind: 'portable', format: 'zip', label: 'Portable folder: unzip and run, nothing installed' },
  { re: (v) => new RegExp(`^PyxForge-Setup-${v}\\.exe$`), os: 'windows', arch: 'x64', kind: 'installer', format: 'exe', label: 'Installer for your user, no administrator rights', recommended: true },
  { re: (v) => new RegExp(`^PyxForge-Portable-${v}\\.zip$`), os: 'windows', arch: 'x64', kind: 'portable', format: 'zip', label: 'Portable folder: unzip and run, nothing installed' },
  { re: (v) => new RegExp(`^PyxForge-${v}-x64\\.msix$`), os: 'windows', arch: 'x64', kind: 'msix', format: 'msix', label: 'MSIX package (the Microsoft Store build)' },
  { re: (v) => new RegExp(`^PyxForge-${v}\\.exe$`), os: 'windows', arch: 'x64', kind: 'program', format: 'exe', label: 'The desktop program on its own' },
  { re: (v) => new RegExp(`^pyxforge-${v}\\.com$`), os: 'windows', arch: 'x64', kind: 'cli', format: 'com', label: 'The same program as a console app, for the command line' },
  { re: (v) => new RegExp(`^PyxForge-${v}-linux-x64\\.deb$`), os: 'linux', arch: 'x64', kind: 'deb', format: 'deb', label: 'Debian and Ubuntu package', recommended: true },
  { re: (v) => new RegExp(`^PyxForge-Portable-${v}-linux-x64\\.tar\\.gz$`), os: 'linux', arch: 'x64', kind: 'portable', format: 'tar.gz', label: 'Portable archive: extract and run, no root' },
  { re: (v) => new RegExp(`^PyxForge-${v}-linux-x64\\.AppImage$`), os: 'linux', arch: 'x64', kind: 'appimage', format: 'AppImage', label: 'AppImage: one file, most distributions' },
  { re: () => /^SHA256SUMS(-[a-z0-9]+)?\.txt$/, os: 'any', arch: 'any', kind: 'checksums', format: 'txt', label: 'SHA-256 checksums' },
  { re: () => /\.spdx\.json$/, os: 'any', arch: 'any', kind: 'sbom', format: 'spdx.json', label: 'Software bill of materials (SPDX 2.3)' },
];

export interface GitHubAsset {
  name: string;
  browser_download_url: string;
  size: number;
  content_type?: string;
  digest?: string | null;
  download_count?: number;
  state?: string;
}

export interface GitHubRelease {
  tag_name: string;
  name: string | null;
  body: string | null;
  html_url: string;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
  assets: GitHubAsset[];
}

const HEX64 = /^[0-9a-f]{64}$/;

export function classifyAsset(a: GitHubAsset, version: string): Asset {
  const v = esc(version);
  const rule = RULES.find((r) => r.re(v).test(a.name));
  const digest = a.digest?.toLowerCase().startsWith('sha256:') ? a.digest.slice(7).toLowerCase() : null;
  const ext = a.name.toLowerCase().endsWith('.tar.gz') ? 'tar.gz' : (a.name.split('.').pop() ?? '');
  return {
    name: a.name,
    url: a.browser_download_url,
    size: a.size,
    sha256: digest && HEX64.test(digest) ? digest : null,
    contentType: a.content_type ?? 'application/octet-stream',
    os: rule?.os ?? 'any',
    arch: rule?.arch ?? 'any',
    kind: rule?.kind ?? 'other',
    format: rule?.format ?? ext,
    label: rule?.label ?? 'Other file',
    recommended: rule?.recommended ?? false,
    downloads: a.download_count ?? 0,
  };
}

const ALLOWED_DOWNLOAD_PREFIX = `https://github.com/${SOURCE_REPO}/releases/download/`;

/** Turns GitHub's release into ours; null for drafts, unpublished or unparsable releases. */
export function normalizeRelease(r: GitHubRelease): Release | null {
  if (r.draft || !r.published_at) return null;
  const version = r.tag_name.replace(/^v/, '');
  if (!parseVersion(version)) return null;
  const assets = r.assets
    .filter((a) => a.state === undefined || a.state === 'uploaded')
    // Every link we hand out must point at this repository's release files.
    .filter((a) => a.browser_download_url.startsWith(ALLOWED_DOWNLOAD_PREFIX))
    .map((a) => classifyAsset(a, version));
  const seen = new Set<string>();
  const platforms: { os: OS; arch: Arch }[] = [];
  for (const a of assets) {
    if (a.os === 'any') continue;
    const k = `${a.os}/${a.arch}`;
    if (!seen.has(k)) {
      seen.add(k);
      platforms.push({ os: a.os, arch: a.arch });
    }
  }
  return {
    tag: r.tag_name,
    version,
    name: r.name?.trim() || `PyxForge ${version}`,
    channel: channelOf(version, r.prerelease),
    prerelease: r.prerelease,
    publishedAt: new Date(r.published_at).toISOString(),
    url: r.html_url,
    notes: r.body ?? '',
    assets,
    platforms,
    checksumsFile: assets.find((a) => a.name === 'SHA256SUMS.txt')?.name ?? assets.find((a) => a.kind === 'checksums')?.name ?? null,
    verified: false,
    issues: ['not validated yet'],
  };
}

/** The body of one version's section ("## 3.1.0-beta.3 (2026-12-23)") in a changelog. */
export function changelogSection(markdown: string, version: string): string | null {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const head = new RegExp(`^##\\s+\\[?v?${esc(version)}\\]?(?:\\s|$)`);
  const from = lines.findIndex((l) => head.test(l));
  if (from < 0) return null;
  const rest = lines.slice(from + 1);
  const to = rest.findIndex((l) => /^##\s/.test(l));
  return (to < 0 ? rest : rest.slice(0, to)).join('\n').trim() || null;
}

// ---- validation ----------------------------------------------------------------------------

/** Reads a sha256sum-style list ("<hex>  <name>" per line). */
export function parseSums(text: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const m = /^([0-9a-fA-F]{64})\s+\*?(.+?)\s*$/.exec(line.trim());
    if (m) out.set(m[2], m[1].toLowerCase());
  }
  return out;
}

/**
 * Checks a release against the text of its checksum files. It is ready to advertise when it
 * has files for some platform, every such file is listed with the digest GitHub reports, and
 * every listed file is attached.
 */
export function validateRelease(r: Release, sumsFiles: Record<string, string>): string[] {
  const issues: string[] = [];
  const files = installableAssets(r);
  if (!files.some((a) => PACKAGE_KINDS.includes(a.kind))) issues.push('no package for any platform');
  const listed = new Map<string, string>();
  for (const [file, text] of Object.entries(sumsFiles)) {
    const sums = parseSums(text);
    if (!sums.size) issues.push(`${file} lists no checksums`);
    for (const [name, sum] of sums) listed.set(name, sum);
  }
  if (!Object.keys(sumsFiles).length) issues.push('no SHA256SUMS file');
  for (const a of files) {
    const want = listed.get(a.name);
    a.listed = !!want;
    if (!want) {
      // A program shipped beside its packages may be left out (the 3.0 dev builds did); a
      // package may not.
      if (PACKAGE_KINDS.includes(a.kind)) issues.push(`${a.name} is not in the checksum list`);
      else if (!a.sha256) issues.push(`${a.name} has neither a listed checksum nor a GitHub digest`);
    } else if (!a.sha256) issues.push(`${a.name} has no digest on GitHub`);
    else if (want !== a.sha256) issues.push(`${a.name}: the checksum list says ${want}, GitHub says ${a.sha256}`);
  }
  for (const [name, sum] of listed) {
    const a = r.assets.find((x) => x.name === name);
    if (!a) issues.push(`${name} is in the checksum list but not attached`);
    else if (a.sha256 && a.sha256 !== sum) issues.push(`${name}: checksum differs from GitHub's`);
  }
  if (r.channel === 'stable' && r.prerelease) issues.push('a stable version marked as a pre-release');
  return [...new Set(issues)];
}

/**
 * Carries validation from the snapshot to a live list: a live release counts as verified only
 * if the snapshot verified it with exactly the same files and digests. A release published or
 * changed since the last validation is listed, but not recommended, until validation runs.
 */
export function applyVerification(live: Release[], validated: Release[]): Release[] {
  const byTag = new Map(validated.map((r) => [r.tag, r]));
  return live.map((r) => {
    const s = byTag.get(r.tag);
    const sig = (x: Release) => installableAssets(x).map((a) => `${a.name}=${a.sha256}`).sort().join('|');
    const same = !!s && s.verified && sig(s) === sig(r);
    const assets = r.assets.map((a) => {
      const was = s?.assets.find((x) => x.name === a.name && x.sha256 === a.sha256);
      return was?.listed === undefined ? a : { ...a, listed: was.listed };
    });
    return { ...r, assets, ...(s?.commit && same ? { commit: s.commit } : {}), verified: same, issues: same ? [] : s && s.verified ? ['files changed since validation'] : (s?.issues ?? ['published since the last validation']) };
  });
}

/** Newest first, by publication date (development builds are not ordered by version). */
export function sortReleases(rs: Release[]): Release[] {
  return [...rs].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || cmpTags(b, a));
}

function cmpTags(a: Release, b: Release) {
  const x = parseVersion(a.version);
  const y = parseVersion(b.version);
  return x && y ? compareVersions(x, y) : 0;
}

/** The newest verified release of a channel. */
export function latestIn(rs: Release[], channel: Channel): Release | null {
  return sortReleases(rs.filter((r) => r.channel === channel && r.verified))[0] ?? null;
}

/** What to offer someone who has not chosen: the newest stable, else the newest beta. */
export function recommended(rs: Release[]): Release | null {
  return latestIn(rs, 'stable') ?? latestIn(rs, 'beta');
}

/**
 * The Windows installer the site offers: a verified release's .exe installer whose digest is
 * known. Null when there is none, and the pages then say so instead of showing a dead button.
 */
export function windowsInstaller(r: Release | null): (Asset & { sha256: string }) | null {
  if (!r?.verified) return null;
  const a = r.assets.find((x) => x.kind === 'installer' && x.os === 'windows' && x.format === 'exe' && x.sha256);
  return a ? (a as Asset & { sha256: string }) : null;
}

/**
 * The Linux files the site offers, the one to have first: the Debian package, the AppImage and the archive of
 * a verified release. Empty when it has none, and the pages then say how to build it.
 */
export function linuxFiles(r: Release | null): Asset[] {
  if (!r?.verified) return [];
  const order: AssetKind[] = ['deb', 'appimage', 'portable'];
  return r.assets.filter((a) => a.os === 'linux' && order.includes(a.kind)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
}

export function installableAssets(r: Release): Asset[] {
  return r.assets.filter((a) => a.os !== 'any');
}

export function primaryAsset(r: Release, os: OS, arch: Arch = 'x64'): Asset | null {
  const mine = r.assets.filter((a) => a.os === os && a.arch === arch);
  return mine.find((a) => a.recommended) ?? mine.find((a) => a.kind === 'portable') ?? mine[0] ?? null;
}

/**
 * The update for a running build, the way PyxForge's own updater chooses (internal/update):
 * a higher version, in the caller's channel or a more stable one. Development builds are
 * compared by date, since their versions (x.y.z-dev.<commit>) do not order.
 */
export function updateFor(rs: Release[], current: string, channel: Channel, builtAt?: string): Release | null {
  const mine = parseVersion(current);
  if (!mine) return null;
  // A development build's version (3.0.0-dev.<commit>) sorts below 3.0.0-rc.N however much
  // newer it is; without its build time any offer could be a downgrade, so make none.
  if (/^dev/i.test(mine.pre[0] ?? '') && !builtAt) return null;
  const allowed: Channel[] = channel === 'stable' ? ['stable'] : channel === 'beta' ? ['stable', 'beta'] : ['stable', 'beta', 'dev'];
  const newer = rs.filter((r) => {
    if (!allowed.includes(r.channel) || !r.verified) return false;
    const v = parseVersion(r.version)!;
    if (compareVersions(v, mine) === 0) return false;
    if (builtAt && r.publishedAt <= builtAt) return false;
    // A development build is newer only by date; anything else must also have a higher version.
    return r.channel === 'dev' ? !!builtAt : compareVersions(v, mine) > 0;
  });
  if (!newer.length) return null;
  // On the development channel the newest build wins; elsewhere the highest version does, so a
  // later back-ported fix (3.0.5 after 3.1.1) is not offered to someone on 3.1.1.
  if (channel === 'dev') return sortReleases(newer)[0];
  return newer.reduce((a, b) => (compareVersions(parseVersion(b.version)!, parseVersion(a.version)!) > 0 ? b : a));
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const u = ['KB', 'MB', 'GB'];
  let i = -1;
  do {
    n /= 1024;
    i++;
  } while (n >= 1024 && i < u.length - 1);
  return `${n.toFixed(n < 10 ? 1 : 0)} ${u[i]}`;
}

export interface Snapshot {
  repo: string;
  generatedAt: string;
  releases: Release[];
}
