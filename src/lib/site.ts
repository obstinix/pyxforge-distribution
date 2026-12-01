// What every page needs: the navigation, the links that never change, and the release data
// bundled at build time (src/data/releases.json, written by scripts/snapshot.mjs).
import snapshotJson from '../data/releases.json';
import { latestIn, recommended, sortReleases, SOURCE_REPO, type Channel, type Release, type Snapshot } from './releases';

export const snapshot = snapshotJson as unknown as Snapshot;
export const releases: Release[] = sortReleases(snapshot.releases);
export const latest: Record<Channel, Release | null> = {
  stable: latestIn(releases, 'stable'),
  beta: latestIn(releases, 'beta'),
  dev: latestIn(releases, 'dev'),
};
export const current = recommended(releases);

export const REPO_URL = `https://github.com/${SOURCE_REPO}`;
export const RELEASES_URL = `${REPO_URL}/releases`;
export const ISSUES_URL = `${REPO_URL}/issues`;
export const DIST_REPO_URL = 'https://github.com/obstinix/pyxforge-distribution';
export const blob = (path: string) => `${REPO_URL}/blob/main/${path}`;

export const NAV = [
  { href: '/features', label: 'Features', n: '01' },
  { href: '/download', label: 'Download', n: '02' },
  { href: '/install', label: 'Install', n: '03' },
  { href: '/releases', label: 'Releases', n: '04' },
  { href: '/docs', label: 'Docs', n: '05' },
  { href: '/architecture', label: 'Architecture', n: '06' },
  { href: '/about', label: 'About', n: '07' },
] as const;

export const CHANNEL_INFO: Record<Channel, { name: string; blurb: string }> = {
  stable: { name: 'Stable', blurb: 'Production releases. None has been published yet.' },
  beta: { name: 'Beta', blurb: 'Betas and release candidates: used for real work, with rough edges.' },
  dev: { name: 'Development', blurb: 'Builds from main between releases, for testing a fix.' },
};

export function fmtDate(iso: string, style: 'long' | 'short' = 'long'): string {
  return new Date(iso).toLocaleDateString('en-GB', style === 'long' ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: '2-digit', month: 'short', year: 'numeric' });
}
