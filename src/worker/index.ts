// The PyxForge distribution Worker: serves the static site (the ASSETS binding) and the
// versioned release API under /api/v1. Release data comes from GitHub Releases, cached at the
// edge; when GitHub is unreachable or rate-limited the API answers from the last good copy, or
// from the snapshot bundled at build time, and says so in `source` and `stale`.

import snapshotJson from '../data/releases.json';
import {
  CHANNELS,
  SOURCE_REPO,
  applyVerification,
  installableAssets,
  latestIn,
  normalizeRelease,
  parseVersion,
  primaryAsset,
  recommended,
  sortReleases,
  updateFor,
  type Arch,
  type Channel,
  type GitHubRelease,
  type OS,
  type Release,
  type Snapshot,
} from '../lib/releases';

export interface Env {
  ASSETS: Fetcher;
  GITHUB_TOKEN?: string; // optional secret: raises GitHub's limit from 60 to 5,000 requests/hour
  GITHUB_API_URL?: string; // tests point this at a stub
  RELEASES_TTL?: string; // seconds a fetched list is fresh (default 300)
}

const API_VERSION = 'v1';
const snapshot = snapshotJson as unknown as Snapshot;

type Source = 'github' | 'edge-cache' | 'stale-cache' | 'snapshot';
interface Data {
  releases: Release[];
  source: Source;
  fetchedAt: string;
  stale: boolean;
  upstreamError?: string;
}

// ---- upstream ------------------------------------------------------------------------------

const FRESH_KEY = 'https://cache.internal/pyxforge/releases/fresh';
const STALE_KEY = 'https://cache.internal/pyxforge/releases/stale';
// One isolate serves many requests: keep the last good list in memory too.
let memo: { data: Data; until: number } | null = null;

async function fetchGitHub(env: Env): Promise<Release[]> {
  const api = env.GITHUB_API_URL || 'https://api.github.com';
  const res = await fetch(`${api}/repos/${SOURCE_REPO}/releases?per_page=100`, {
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'pyxforge-distribution-worker',
      ...(env.GITHUB_TOKEN ? { Authorization: `Bearer ${env.GITHUB_TOKEN}` } : {}),
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    const left = res.headers.get('x-ratelimit-remaining');
    throw new Error(left === '0' ? 'GitHub rate limit reached' : `GitHub answered ${res.status}`);
  }
  const raw = (await res.json()) as GitHubRelease[];
  if (!Array.isArray(raw)) throw new Error('GitHub answered with something other than a list');
  const live = sortReleases(raw.map(normalizeRelease).filter((r): r is Release => r !== null));
  return applyVerification(live, snapshot.releases);
}

async function cacheGet(key: string): Promise<{ releases: Release[]; fetchedAt: string } | null> {
  try {
    const hit = await caches.default.match(key);
    return hit ? await hit.json() : null;
  } catch {
    return null;
  }
}

function cachePut(key: string, body: unknown, ttl: number) {
  return caches.default
    .put(key, new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${ttl}` } }))
    .catch(() => {});
}

export async function loadReleases(env: Env, ctx: ExecutionContext): Promise<Data> {
  const ttl = Math.max(30, Number(env.RELEASES_TTL) || 300);
  const now = Date.now();
  if (memo && memo.until > now) return memo.data;

  const fresh = await cacheGet(FRESH_KEY);
  if (fresh) {
    const data: Data = { ...fresh, source: 'edge-cache', stale: false };
    memo = { data, until: now + 30_000 };
    return data;
  }
  try {
    const releases = await fetchGitHub(env);
    const body = { releases, fetchedAt: new Date().toISOString() };
    ctx.waitUntil(Promise.all([cachePut(FRESH_KEY, body, ttl), cachePut(STALE_KEY, body, 7 * 86400)]));
    const data: Data = { ...body, source: 'github', stale: false };
    memo = { data, until: now + 30_000 };
    return data;
  } catch (e) {
    const upstreamError = e instanceof Error ? e.message : String(e);
    const old = await cacheGet(STALE_KEY);
    // Back off for a minute either way, so a failing GitHub is not asked on every request.
    const data: Data = old
      ? { ...old, source: 'stale-cache', stale: true, upstreamError }
      : { releases: snapshot.releases, fetchedAt: snapshot.generatedAt, source: 'snapshot', stale: true, upstreamError };
    memo = { data, until: now + 60_000 };
    return data;
  }
}

/** For tests: forget the in-memory copy. */
export function resetMemo() {
  memo = null;
}

// ---- responses -----------------------------------------------------------------------------

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cross-Origin-Resource-Policy': 'cross-origin',
};

function json(body: unknown, status = 200, data?: Data, extra: Record<string, string> = {}): Response {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*', // public, read-only data
    'Cache-Control': status === 200 ? (data?.stale ? 'public, max-age=30' : 'public, max-age=60, s-maxage=300') : 'no-store',
    ...SECURITY_HEADERS,
    ...extra,
  };
  if (data) {
    headers['X-PyxForge-Source'] = data.source;
    headers['X-PyxForge-Fetched-At'] = data.fetchedAt;
  }
  return new Response(JSON.stringify(body, null, 2) + '\n', { status, headers });
}

function meta(data: Data) {
  return { apiVersion: API_VERSION, repo: SOURCE_REPO, source: data.source, fetchedAt: data.fetchedAt, stale: data.stale };
}

function problem(status: number, code: string, message: string, extra: Record<string, unknown> = {}) {
  return json({ error: { status, code, message, ...extra } }, status);
}

const OSES = ['windows', 'linux', 'macos'] as const;
const ARCHES = ['x64', 'arm64'] as const;

function pick<T extends string>(v: string | null, allowed: readonly T[], name: string): T | null | Response {
  if (v === null || v === '') return null;
  const lower = v.toLowerCase();
  return (allowed as readonly string[]).includes(lower) ? (lower as T) : problem(400, 'invalid_parameter', `${name} must be one of: ${allowed.join(', ')}`, { parameter: name });
}

function summary(r: Release) {
  return {
    tag: r.tag,
    version: r.version,
    name: r.name,
    channel: r.channel,
    prerelease: r.prerelease,
    publishedAt: r.publishedAt,
    url: r.url,
    platforms: r.platforms,
    assetCount: installableAssets(r).length,
    verified: r.verified,
    ...(r.issues.length ? { issues: r.issues } : {}),
  };
}

// ---- routes --------------------------------------------------------------------------------

export async function handleApi(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const q = url.searchParams;

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS', 'Access-Control-Max-Age': '86400' } });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return problem(405, 'method_not_allowed', 'The API is read-only: use GET.');

  if (path === '/api' || path === '/api/v1') {
    return json({
      apiVersion: API_VERSION,
      endpoints: {
        '/api/v1/releases': 'Release history. ?channel=stable|beta|dev, ?limit=1-100',
        '/api/v1/releases/latest': 'The recommended release: newest stable, else newest beta',
        '/api/v1/releases/stable': 'Newest stable release',
        '/api/v1/releases/beta': 'Newest beta or release candidate',
        '/api/v1/releases/dev': 'Newest development build',
        '/api/v1/releases/{tag}': 'One release by tag, such as v3.0.0-rc.2',
        '/api/v1/downloads': 'Download files. ?channel=, ?os=windows|linux|macos, ?arch=x64|arm64',
        '/api/v1/platforms': 'Platforms with a published download, per channel',
        '/api/v1/update': 'Update check. ?current=<version>&channel=stable|beta|dev[&built=<ISO time>]',
        '/api/v1/health': 'Service health and where the data came from',
      },
    });
  }

  if (path === '/api/v1/health') {
    const data = await loadReleases(env, ctx);
    return json(
      { status: data.stale ? 'degraded' : 'ok', ...meta(data), releases: data.releases.length, snapshotGeneratedAt: snapshot.generatedAt, ...(data.upstreamError ? { upstreamError: data.upstreamError } : {}) },
      200,
      data,
      { 'Cache-Control': 'no-store' },
    );
  }

  const channel = pick<Channel>(q.get('channel'), CHANNELS, 'channel');
  if (channel instanceof Response) return channel;

  if (path === '/api/v1/releases') {
    const limitRaw = q.get('limit');
    const limit = limitRaw === null ? 100 : Number(limitRaw);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) return problem(400, 'invalid_parameter', 'limit must be a whole number from 1 to 100', { parameter: 'limit' });
    const data = await loadReleases(env, ctx);
    const list = data.releases.filter((r) => !channel || r.channel === channel).slice(0, limit);
    return json({ ...meta(data), count: list.length, releases: list.map(summary) }, 200, data);
  }

  const m = /^\/api\/v1\/releases\/([^/]+)$/.exec(path);
  if (m) {
    const which = decodeURIComponent(m[1]);
    const data = await loadReleases(env, ctx);
    let r: Release | null;
    if (which === 'latest') r = recommended(data.releases);
    else if ((CHANNELS as readonly string[]).includes(which)) r = latestIn(data.releases, which as Channel);
    else {
      if (!/^v?\d+\.\d+\.\d+[0-9A-Za-z.+-]*$/.test(which)) return problem(400, 'invalid_parameter', 'A release is named by its tag, such as v3.0.0-rc.2', { parameter: 'tag' });
      const tag = which.startsWith('v') ? which : `v${which}`;
      r = data.releases.find((x) => x.tag === tag) ?? null;
    }
    if (!r) {
      const what = which === 'latest' ? 'No stable or beta release has been published yet' : (CHANNELS as readonly string[]).includes(which) ? `No ${which} release has been published yet` : `There is no published release ${which}`;
      return json({ ...meta(data), error: { status: 404, code: 'release_not_found', message: what } }, 404, data);
    }
    return json({ ...meta(data), release: r }, 200, data);
  }

  if (path === '/api/v1/downloads') {
    const os = pick<OS>(q.get('os'), OSES as unknown as OS[], 'os');
    if (os instanceof Response) return os;
    const arch = pick<Arch>(q.get('arch'), ARCHES as unknown as Arch[], 'arch');
    if (arch instanceof Response) return arch;
    const data = await loadReleases(env, ctx);
    const r = channel ? latestIn(data.releases, channel) : recommended(data.releases);
    if (!r) return json({ ...meta(data), error: { status: 404, code: 'release_not_found', message: channel ? `No ${channel} release has been published yet` : 'No release has been published yet' } }, 404, data);
    const files = r.assets.filter((a) => (!os || a.os === os || a.os === 'any') && (!arch || a.arch === arch || a.arch === 'any'));
    const primary = os ? primaryAsset(r, os, arch ?? 'x64') : null;
    return json(
      {
        ...meta(data),
        release: summary(r),
        recommended: primary,
        ...(os && !primary ? { notice: os === 'macos' ? 'PyxForge for macOS is coming soon' : `${r.tag} has no ${os}${arch ? ` ${arch}` : ''} download` } : {}),
        files,
      },
      200,
      data,
    );
  }

  if (path === '/api/v1/platforms') {
    const data = await loadReleases(env, ctx);
    const channels = Object.fromEntries(
      CHANNELS.map((c) => {
        const r = latestIn(data.releases, c);
        return [c, r ? { tag: r.tag, platforms: r.platforms.map((p) => ({ ...p, formats: r.assets.filter((a) => a.os === p.os && a.arch === p.arch).map((a) => a.format) })) } : null];
      }),
    );
    const offered = recommended(data.releases);
    const linux = !!offered && !!primaryAsset(offered, 'linux');
    return json(
      {
        ...meta(data),
        channels,
        support: {
          windows: { status: 'supported', minimum: 'Windows 10 version 1809, x64', note: 'Programs are not code-signed yet; SmartScreen warns on first run.' },
          linux: { status: linux ? 'supported' : 'supported-from-source', minimum: 'x64 with X11 or Wayland, OpenGL 2.1', note: linux ? 'Tested on Ubuntu 24.04.' : 'Packages (.deb, AppImage, archive) are built in CI but not yet attached to a release.' },
          macos: { status: 'coming-soon', note: 'Coming soon.' },
        },
      },
      200,
      data,
    );
  }

  if (path === '/api/v1/update') {
    const current = q.get('current');
    if (!current || !parseVersion(current)) return problem(400, 'invalid_parameter', 'current must be a version, such as 3.0.0-rc.2', { parameter: 'current' });
    const built = q.get('built');
    if (built && Number.isNaN(Date.parse(built))) return problem(400, 'invalid_parameter', 'built must be an ISO 8601 time', { parameter: 'built' });
    const ch: Channel = channel ?? (parseVersion(current)!.pre.length ? (/^dev/i.test(parseVersion(current)!.pre[0]) ? 'dev' : 'beta') : 'stable');
    const data = await loadReleases(env, ctx);
    const r = updateFor(data.releases, current, ch, built ? new Date(built).toISOString() : undefined);
    return json({ ...meta(data), current: current.replace(/^v/, ''), channel: ch, updateAvailable: !!r, release: r ? summary(r) : null, notes: r?.notes ?? null }, 200, data);
  }

  return problem(404, 'not_found', `No API route ${path}. See /api/v1.`);
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(req, env, ctx);
      } catch (e) {
        console.error('api error', e);
        return problem(500, 'internal_error', 'Something went wrong on our side; GitHub Releases has the same files.', { fallback: `https://github.com/${SOURCE_REPO}/releases` });
      }
    }
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
