// Release data for the pages, read at build time from the validated snapshot, and the addresses
// that never change.
import reference from '../data/reference.json';
import snapshotJson from '../data/releases.json';
import { formatBytes, linuxFiles, recommended, sortReleases, SOURCE_REPO, windowsInstaller, type Snapshot } from './releases';

const snapshot = snapshotJson as unknown as Snapshot;

/** The release the site offers, and its Windows installer. Null when none is verified. */
export const release = recommended(sortReleases(snapshot.releases));
export const installer = windowsInstaller(release);
/** Its files for Linux, the package first. Empty when it has none. */
export const linux = linuxFiles(release);
/** The verified releases before it, newest first. */
export const earlier = sortReleases(snapshot.releases).filter((r) => r.verified && r.channel !== 'dev' && release && r.publishedAt < release.publishedAt);

export const REPO_URL = `https://github.com/${SOURCE_REPO}`;
export const RELEASES_URL = `${REPO_URL}/releases`;
export const ISSUES_URL = `${REPO_URL}/issues`;
export const NEW_ISSUE_URL = `${REPO_URL}/issues/new/choose`;
export const CHANGELOG_URL = `${REPO_URL}/blob/main/CHANGELOG.md`;
export const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;
export const PRIVACY_URL = `${REPO_URL}/blob/main/PRIVACY.md`;

export const status = release?.channel === 'stable' ? 'Stable' : 'Beta';
export const size = installer ? formatBytes(installer.size).replace(' ', '\u00a0') : null;
export const hashCommand = installer ? `Get-FileHash .\\${installer.name} -Algorithm SHA256` : null;
export const version = release?.version ?? null;
/** The version with its status, unless its number already says it. */
export const named = version && (version.includes(status.toLowerCase()) ? version : `${version} (${status.toLowerCase()})`);
/** The release the documentation, the graph and the recorded output were made from. */
export const documented = reference.tag.replace(/^v/, '');

export const fmtDate = (iso: string): string => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const released = release ? fmtDate(release.publishedAt) : null;
