import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import raw from './fixtures/github-releases.json';
import beta3 from './fixtures/github-release-v3.1.0-beta.3.json';
import {
  changelogSection,
  channelOf,
  classifyAsset,
  compareVersions,
  formatBytes,
  latestIn,
  linuxFiles,
  normalizeRelease,
  parseVersion,
  primaryAsset,
  recommended,
  sortReleases,
  updateFor,
  applyVerification,
  parseSums,
  validateRelease,
  windowsInstaller,
  type GitHubRelease,
  type Release,
} from '../src/lib/releases';

const sumsOf = (tag: string) => ({ 'SHA256SUMS.txt': readFileSync(new URL(`./fixtures/SHA256SUMS-${tag}.txt`, import.meta.url), 'utf8') });
const verify = (r: Release): Release => {
  const issues = validateRelease(r, sumsOf(r.tag));
  return { ...r, verified: issues.length === 0, issues };
};
const releases = sortReleases((raw as GitHubRelease[]).map(normalizeRelease).filter((r): r is Release => r !== null)).map(verify);
const v = (s: string) => parseVersion(s)!;

describe('versions', () => {
  it('orders by Semantic Versioning precedence', () => {
    const ordered = ['1.0.0-alpha', '1.0.0-alpha.1', '1.0.0-alpha.beta', '1.0.0-beta', '1.0.0-beta.2', '1.0.0-beta.11', '1.0.0-rc.1', '1.0.0', '1.0.1', '1.1.0', '2.0.0'];
    for (let i = 1; i < ordered.length; i++) expect(compareVersions(v(ordered[i - 1]), v(ordered[i]))).toBeLessThan(0);
    expect(compareVersions(v('3.1.0-beta.1'), v('3.1.0-beta.1'))).toBe(0);
    expect(compareVersions(v('3.1.0-beta.1'), v('3.0.0-rc.2'))).toBeGreaterThan(0);
  });
  it('rejects what is not a version', () => {
    for (const bad of ['', '3', '3.1', 'latest', '03.1.0', '3.1.0-', 'v3.1.0 ; rm']) expect(parseVersion(bad)).toBeNull();
    expect(parseVersion('v3.0.0-dev.9237c75')?.pre).toEqual(['dev', '9237c75']);
  });
  it('assigns channels from the version and the pre-release flag', () => {
    expect(channelOf('3.1.0', false)).toBe('stable');
    expect(channelOf('3.1.0', true)).toBe('beta');
    expect(channelOf('3.1.0-beta.1', true)).toBe('beta');
    expect(channelOf('3.0.0-rc.2', true)).toBe('beta');
    expect(channelOf('3.0.0-rc.2', false)).toBe('beta'); // a suffix is never stable
    expect(channelOf('3.0.0-dev.9237c75', true)).toBe('dev');
  });
});

describe('the real releases', () => {
  it('drops drafts and keeps published releases', () => {
    expect(releases.map((r) => r.tag)).toEqual(['v3.0.0-dev.9237c75', 'v3.0.0-rc.2']);
  });
  it('never mixes channels', () => {
    expect(latestIn(releases, 'stable')).toBeNull();
    expect(latestIn(releases, 'beta')?.tag).toBe('v3.0.0-rc.2');
    expect(latestIn(releases, 'dev')?.tag).toBe('v3.0.0-dev.9237c75');
    expect(recommended(releases)?.tag).toBe('v3.0.0-rc.2'); // not the newer dev build
  });
  it('classifies every file and takes checksums from GitHub', () => {
    const rc2 = releases.find((r) => r.tag === 'v3.0.0-rc.2')!;
    expect(rc2.assets.map((a) => [a.name, a.kind, a.os])).toEqual([
      ['PyxForge-Portable-3.0.0-rc.2.zip', 'portable', 'windows'],
      ['PyxForge-Setup-3.0.0-rc.2.exe', 'installer', 'windows'],
      ['SHA256SUMS.txt', 'checksums', 'any'],
    ]);
    expect(rc2.assets[1].sha256).toBe('f8207ba7d4dd4ac0ccfd33ab46d076b3dcc116a1b1cc279c12ef08b83052d1c3');
    expect(rc2.platforms).toEqual([{ os: 'windows', arch: 'x64' }]);
    expect(rc2.checksumsFile).toBe('SHA256SUMS.txt');
    expect(primaryAsset(rc2, 'windows')?.name).toBe('PyxForge-Setup-3.0.0-rc.2.exe');
    expect(primaryAsset(rc2, 'linux')).toBeNull(); // no Linux file is invented
  });
});

describe('assets', () => {
  const a = (name: string, digest?: string) => classifyAsset({ name, browser_download_url: `https://github.com/obstinix/PyxForge/releases/download/v3.1.0/${name}`, size: 1, digest }, '3.1.0');
  it('recognises the names PyxForge packaging writes', () => {
    expect(a('PyxForge-3.1.0-linux-x64.deb').kind).toBe('deb');
    expect(a('PyxForge-Portable-3.1.0-linux-x64.tar.gz')).toMatchObject({ kind: 'portable', os: 'linux', format: 'tar.gz' });
    expect(a('PyxForge-3.1.0-linux-x64.AppImage').kind).toBe('appimage');
    expect(a('PyxForge-3.1.0-x64.msix').kind).toBe('msix');
    expect(a('pyxforge-3.1.0.com').kind).toBe('cli');
    expect(a('PyxForge-3.1.0.exe').kind).toBe('program');
    expect(a('SHA256SUMS-linux.txt').kind).toBe('checksums');
    expect(a('PyxForge-3.1.0.spdx.json').kind).toBe('sbom');
  });
  it('offers the Linux files of a verified release, the package first', () => {
    const names = ['PyxForge-Portable-3.1.0-linux-x64.tar.gz', 'PyxForge-Beta-Windows-x64.exe', 'PyxForge-3.1.0-linux-x64.AppImage', 'SHA256SUMS-linux.txt', 'PyxForge-3.1.0-linux-x64.deb'];
    const r = { verified: true, assets: names.map((n) => a(n)) } as Release;
    expect(linuxFiles(r).map((x) => x.kind)).toEqual(['deb', 'appimage', 'portable']);
    expect(linuxFiles({ ...r, verified: false })).toEqual([]);
    expect(linuxFiles(null)).toEqual([]);
  });
  it('does not trust a file whose version is another release’s', () => {
    expect(a('PyxForge-Setup-3.0.0.exe').kind).toBe('other');
  });
  it('accepts only well-formed SHA-256 digests', () => {
    expect(a('x', 'sha256:' + 'A'.repeat(64)).sha256).toBe('a'.repeat(64));
    expect(a('x', 'sha256:abc').sha256).toBeNull();
    expect(a('x', 'md5:' + 'a'.repeat(32)).sha256).toBeNull();
  });
  it('drops links that do not point at this repository', () => {
    const r = normalizeRelease({
      tag_name: 'v3.1.0',
      name: null,
      body: null,
      html_url: '',
      draft: false,
      prerelease: false,
      published_at: '2026-12-01T00:00:00Z',
      assets: [{ name: 'PyxForge-Setup-3.1.0.exe', browser_download_url: 'https://evil.example/PyxForge-Setup-3.1.0.exe', size: 1 }],
    })!;
    expect(r.assets).toEqual([]);
    expect(r.name).toBe('PyxForge 3.1.0');
  });
});

describe('update checks', () => {
  const mk = (tag: string, publishedAt: string, prerelease = true): Release =>
    ({ ...normalizeRelease({ tag_name: tag, name: null, body: '', html_url: '', draft: false, prerelease, published_at: publishedAt, assets: [] })!, verified: true, issues: [] });
  const all = [
    mk('v3.0.0-rc.2', '2026-10-20T00:00:00Z'),
    mk('v3.0.0-dev.9237c75', '2026-10-25T00:00:00Z'),
    mk('v3.1.0-beta.1', '2026-12-01T00:00:00Z'),
    mk('v3.1.0', '2027-01-10T00:00:00Z', false),
    mk('v3.0.5', '2027-01-20T00:00:00Z', false),
  ];
  it('offers stable users only stable releases, highest version first', () => {
    expect(updateFor(all, '3.0.0', 'stable')?.tag).toBe('v3.1.0');
    expect(updateFor(all, '3.1.0', 'stable')).toBeNull(); // not the later 3.0.5
  });
  it('offers beta users the higher of beta and stable', () => {
    expect(updateFor(all, '3.0.0-rc.2', 'beta')?.tag).toBe('v3.1.0');
    expect(updateFor(all.slice(0, 3), '3.0.0-rc.2', 'beta')?.tag).toBe('v3.1.0-beta.1');
    expect(updateFor(all.slice(0, 3), '3.1.0-beta.1', 'beta')).toBeNull();
  });
  it('compares development builds by date', () => {
    expect(updateFor(all.slice(0, 2), '3.0.0-dev.aaaaaaa', 'dev', '2026-10-21T00:00:00Z')?.tag).toBe('v3.0.0-dev.9237c75');
    expect(updateFor(all.slice(0, 2), '3.0.0-dev.aaaaaaa', 'dev', '2026-10-26T00:00:00Z')).toBeNull();
    expect(updateFor(all.slice(0, 2), '3.0.0-dev.aaaaaaa', 'dev')).toBeNull(); // no build time, no guess
  });
  it('ignores an unparsable current version', () => {
    expect(updateFor(all, 'banana', 'stable')).toBeNull();
  });
});

describe('validation', () => {
  it('passes the real releases against their real checksum lists', () => {
    for (const r of releases) expect(r.issues, r.tag).toEqual([]);
    const dev = releases.find((r) => r.tag.includes('dev'))!;
    // The dev build's list covers its packages, not the standalone programs beside them.
    expect(dev.assets.filter((a) => a.listed === false).map((a) => a.kind).sort()).toEqual(['cli', 'program']);
  });
  it('reads sha256sum lists, binary marker and CRLF included', () => {
    const m = parseSums(`${'a'.repeat(64)} *one.exe

${'B'.repeat(64)}  two files.zip
not a line
`);
    expect([...m]).toEqual([['one.exe', 'a'.repeat(64)], ['two files.zip', 'b'.repeat(64)]]);
  });
  it('rejects a release whose list and GitHub disagree, or which has no list', () => {
    const rc2 = normalizeRelease((raw as GitHubRelease[]).find((r) => r.tag_name === 'v3.0.0-rc.2')!)!;
    const bad = sumsOf('v3.0.0-rc.2')['SHA256SUMS.txt'].replace('f8207b', '000000');
    expect(validateRelease(rc2, { 'SHA256SUMS.txt': bad }).join()).toContain('the checksum list says');
    expect(validateRelease(rc2, {})).toContain('no SHA256SUMS file');
    expect(validateRelease(rc2, { 'SHA256SUMS.txt': `${'c'.repeat(64)}  ghost.exe` }).join()).toContain('ghost.exe is in the checksum list but not attached');
  });
  it('keeps unvalidated or changed releases out of recommendations', () => {
    const live = (raw as GitHubRelease[]).map(normalizeRelease).filter((r): r is Release => r !== null);
    expect(latestIn(live, 'beta')).toBeNull(); // nothing validated yet
    const carried = applyVerification(live, releases);
    expect(latestIn(carried, 'beta')?.tag).toBe('v3.0.0-rc.2');
    const tampered = live.map((r) => ({ ...r, assets: r.assets.map((a) => (a.kind === 'installer' ? { ...a, sha256: 'f'.repeat(64) } : a)) }));
    const after = applyVerification(tampered, releases);
    expect(after.every((r) => !r.verified)).toBe(true);
    expect(after[0].issues).toEqual(['files changed since validation']);
  });
  it('carries the tag commit from validation only while the files are unchanged', () => {
    const live = (raw as GitHubRelease[]).map(normalizeRelease).filter((r): r is Release => r !== null);
    const sha = 'b6aca7c9d2976d5289c26cdd6935d98da4d366d4';
    const validated = releases.map((r) => ({ ...r, commit: sha }));
    expect(applyVerification(live, validated).find((r) => r.verified)?.commit).toBe(sha);
    const tampered = live.map((r) => ({ ...r, assets: r.assets.map((a) => (a.kind === 'installer' ? { ...a, sha256: 'f'.repeat(64) } : a)) }));
    expect(applyVerification(tampered, validated).some((r) => r.commit)).toBe(false);
  });
});

it('formats sizes', () => {
  expect(formatBytes(512)).toBe('512 B');
  expect(formatBytes(31190538)).toBe('30 MB');
  expect(formatBytes(1536)).toBe('1.5 KB');
});

describe('names without a version (3.1.0-beta.3 on)', () => {
  const release = verify(normalizeRelease(beta3 as GitHubRelease)!);
  it('recognises the files of the real release', () => {
    expect(release.assets.map((a) => [a.name, a.kind, a.os, a.arch])).toEqual([
      ['PyxForge-Beta-Windows-x64-Portable.zip', 'portable', 'windows', 'x64'],
      ['PyxForge-Beta-Windows-x64.exe', 'installer', 'windows', 'x64'],
      ['PyxForge-Beta-Windows-x64.spdx.json', 'sbom', 'any', 'any'],
      ['SHA256SUMS.txt', 'checksums', 'any', 'any'],
    ]);
  });
  it('verifies it against its own checksum list and offers the installer', () => {
    expect(release.issues).toEqual([]);
    expect(release.channel).toBe('beta'); // though GitHub does not mark it a pre-release
    expect(recommended([release, ...releases])?.tag).toBe('v3.1.0-beta.3');
    const exe = windowsInstaller(release)!;
    expect(exe.name).toBe('PyxForge-Beta-Windows-x64.exe');
    expect(exe.sha256).toBe('1f107ec6e065ad6aeaf187629a28d45df62e72d2b9c415ed5f7ddb13bdc84f21');
    expect(exe.size).toBe(51_993_887);
  });
  it('keeps offering the versioned name, and knows the stable one', () => {
    expect(windowsInstaller(releases.find((r) => r.tag === 'v3.0.0-rc.2')!)?.name).toBe('PyxForge-Setup-3.0.0-rc.2.exe');
    const stable = classifyAsset({ name: 'PyxForge-Windows-x64.exe', browser_download_url: '', size: 1 }, '3.1.0');
    expect([stable.kind, stable.os, stable.recommended]).toEqual(['installer', 'windows', true]);
    expect(classifyAsset({ name: 'NotPyxForge-Beta-Windows-x64.exe', browser_download_url: '', size: 1 }, '3.1.0').kind).toBe('other');
  });
  it('offers nothing from a release that did not validate', () => {
    expect(windowsInstaller({ ...release, verified: false })).toBeNull();
    expect(windowsInstaller(null)).toBeNull();
  });
});

describe('changelogSection', () => {
  const log = '# Changelog\n\n## 3.1.0 (2027-01-10)\n\nStable.\n\n## 3.1.0-beta.3 (2026-12-23)\n\nThe Beta.\n\n### Editor\n\n- Tabs.\n\n## 3.0.0\n\nOld.\n';
  it('takes one version, without its neighbours or its heading', () => {
    expect(changelogSection(log, '3.1.0-beta.3')).toBe('The Beta.\n\n### Editor\n\n- Tabs.');
    expect(changelogSection(log, '3.1.0')).toBe('Stable.');
    expect(changelogSection(log, '3.0.0')).toBe('Old.');
  });
  it('is null when the version is not there', () => expect(changelogSection(log, '3.1')).toBeNull());
});
