import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import raw from './fixtures/github-releases.json';
import worker, { resetMemo, type Env } from '../src/worker/index';

// The Worker falls back on, and takes validation from, the snapshot bundled at build time. The
// real one changes with every release, so these tests bundle a fixed one: the fixture releases,
// validated against their own SHA256SUMS.
vi.mock('../src/data/releases.json', async () => {
  const { readFileSync } = await import('node:fs');
  const { normalizeRelease, sortReleases, validateRelease } = await import('../src/lib/releases');
  const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
  const releases = sortReleases(JSON.parse(fixture('github-releases.json')).map(normalizeRelease).filter(Boolean)).map((r) => {
    const issues = validateRelease(r, { 'SHA256SUMS.txt': fixture(`SHA256SUMS-${r.tag}.txt`) });
    return { ...r, verified: issues.length === 0, issues };
  });
  return { default: { repo: 'obstinix/PyxForge', generatedAt: '2026-12-01T00:00:00.000Z', releases } };
});

// A Cache API stand-in with the same semantics the Worker relies on (match/put by URL).
class MemoryCache {
  store = new Map<string, string>();
  async match(key: string) {
    const v = this.store.get(key);
    return v === undefined ? undefined : new Response(v);
  }
  async put(key: string, res: Response) {
    this.store.set(key, await res.text());
  }
}

let cache: MemoryCache;
let upstream: ReturnType<typeof vi.fn>;
const waits: Promise<unknown>[] = [];
const ctx = { waitUntil: (p: Promise<unknown>) => waits.push(p), passThroughOnException() {} } as unknown as ExecutionContext;
const env: Env = { ASSETS: { fetch: async () => new Response('asset') } as unknown as Fetcher, GITHUB_API_URL: 'https://stub.github' };

async function get(path: string, init?: RequestInit) {
  const res = await worker.fetch(new Request(`https://site.test${path}`, init), env, ctx);
  await Promise.all(waits.splice(0));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const body: any = res.headers.get('content-type')?.includes('json') ? await res.json() : await res.text();
  return { res, body };
}

beforeEach(() => {
  resetMemo();
  cache = new MemoryCache();
  vi.stubGlobal('caches', { default: cache });
  upstream = vi.fn(async () => new Response(JSON.stringify(raw), { status: 200 }));
  vi.stubGlobal('fetch', upstream);
});
afterEach(() => vi.unstubAllGlobals());

describe('release endpoints', () => {
  it('lists releases newest first, without drafts', async () => {
    const { res, body } = await get('/api/v1/releases');
    expect(res.status).toBe(200);
    expect(body.source).toBe('github');
    expect(body.releases.map((r: { tag: string }) => r.tag)).toEqual(['v3.0.0-dev.9237c75', 'v3.0.0-rc.2']);
    expect(res.headers.get('cache-control')).toContain('s-maxage=300');
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
  });
  it('filters by channel and limit', async () => {
    expect((await get('/api/v1/releases?channel=beta')).body.releases.map((r: { tag: string }) => r.tag)).toEqual(['v3.0.0-rc.2']);
    expect((await get('/api/v1/releases?limit=1')).body.count).toBe(1);
  });
  it('answers latest with the newest stable, else beta, never dev', async () => {
    const { body } = await get('/api/v1/releases/latest');
    expect(body.release.tag).toBe('v3.0.0-rc.2');
    expect(body.release.assets[1].sha256).toMatch(/^[0-9a-f]{64}$/);
  });
  it('answers 404 for a channel with no release', async () => {
    const { res, body } = await get('/api/v1/releases/stable');
    expect(res.status).toBe(404);
    expect(body.error.code).toBe('release_not_found');
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
  it('finds a release by tag, with or without the v', async () => {
    expect((await get('/api/v1/releases/v3.0.0-rc.2')).body.release.channel).toBe('beta');
    expect((await get('/api/v1/releases/3.0.0-rc.2')).body.release.tag).toBe('v3.0.0-rc.2');
    expect((await get('/api/v1/releases/v9.9.9')).res.status).toBe(404);
    expect((await get('/api/v1/releases/%3Cscript%3E')).res.status).toBe(400);
  });
  it('selects downloads per platform without inventing any', async () => {
    const win = (await get('/api/v1/downloads?os=windows')).body;
    expect(win.recommended.name).toBe('PyxForge-Setup-3.0.0-rc.2.exe');
    const linux = (await get('/api/v1/downloads?os=linux&channel=beta')).body;
    expect(linux.recommended).toBeNull();
    expect(linux.notice).toContain('no linux');
    const mac = (await get('/api/v1/downloads?os=macos')).body;
    expect(mac.recommended).toBeNull();
    expect(mac.notice).toBe('PyxForge for macOS is coming soon');
    expect(linux.files.every((f: { os: string }) => f.os === 'any')).toBe(true);
    const dev = (await get('/api/v1/downloads?channel=dev&os=windows')).body;
    expect(dev.release.tag).toBe('v3.0.0-dev.9237c75');
  });
  it('validates parameters', async () => {
    for (const p of ['/api/v1/releases?channel=nightly', '/api/v1/releases?limit=0', '/api/v1/releases?limit=abc', '/api/v1/downloads?os=beos', '/api/v1/downloads?arch=mips', '/api/v1/update', '/api/v1/update?current=x', '/api/v1/update?current=3.0.0&built=yesterday']) {
      const { res, body } = await get(p);
      expect(res.status, p).toBe(400);
      expect(body.error.code).toBe('invalid_parameter');
    }
  });
  it('is read-only', async () => {
    expect((await get('/api/v1/releases', { method: 'POST' })).res.status).toBe(405);
    expect((await get('/api/v1/releases', { method: 'OPTIONS' })).res.status).toBe(204);
  });
  it('lists platforms per channel', async () => {
    const { body } = await get('/api/v1/platforms');
    expect(body.channels.stable).toBeNull();
    expect(body.channels.beta.platforms).toEqual([{ os: 'windows', arch: 'x64', formats: ['zip', 'exe'] }]);
    expect(body.support.macos).toEqual({ status: 'coming-soon', note: 'Coming soon.' });
  });
  it('checks for updates', async () => {
    const none = (await get('/api/v1/update?current=3.0.0-rc.2')).body;
    expect(none).toMatchObject({ channel: 'beta', updateAvailable: false, release: null });
    const some = (await get('/api/v1/update?current=3.0.0-rc.1')).body;
    expect(some.release.tag).toBe('v3.0.0-rc.2');
    const dev = (await get('/api/v1/update?current=3.0.0-dev.1234567&built=2026-10-21T00:00:00Z')).body;
    expect(dev).toMatchObject({ channel: 'dev', updateAvailable: true });
  });
  it('404s unknown routes and passes the rest to the site', async () => {
    expect((await get('/api/v2/releases')).res.status).toBe(404);
    expect((await get('/download')).body).toBe('asset');
  });
});

describe('caching and upstream failures', () => {
  it('asks GitHub once, then answers from the cache', async () => {
    await get('/api/v1/releases');
    resetMemo();
    const { body } = await get('/api/v1/releases');
    expect(upstream).toHaveBeenCalledTimes(1);
    expect(body.source).toBe('edge-cache');
  });
  it('falls back to the last good copy when GitHub is rate-limited', async () => {
    await get('/api/v1/releases');
    cache.store.delete('https://cache.internal/pyxforge/releases/fresh');
    resetMemo();
    upstream.mockImplementation(async () => new Response('{}', { status: 403, headers: { 'x-ratelimit-remaining': '0' } }));
    const { res, body } = await get('/api/v1/health');
    expect(body).toMatchObject({ status: 'degraded', source: 'stale-cache', stale: true, upstreamError: 'GitHub rate limit reached' });
    expect(res.status).toBe(200);
  });
  it('falls back to the build snapshot when there is nothing cached', async () => {
    upstream.mockImplementation(async () => {
      throw new TypeError('network down');
    });
    const { res, body } = await get('/api/v1/releases/latest');
    expect(res.status).toBe(200);
    expect(body.source).toBe('snapshot');
    expect(body.stale).toBe(true);
    expect(res.headers.get('cache-control')).toBe('public, max-age=30');
  });
  it('treats a malformed answer as a failure', async () => {
    upstream.mockImplementation(async () => new Response('{"message":"x"}', { status: 200 }));
    expect((await get('/api/v1/health')).body.source).toBe('snapshot');
  });
  it('lists but does not recommend a release whose files changed since validation', async () => {
    const changed = structuredClone(raw);
    changed.find((r) => r.tag_name === 'v3.0.0-rc.2')!.assets[1].digest = 'sha256:' + 'e'.repeat(64);
    upstream.mockImplementation(async () => new Response(JSON.stringify(changed), { status: 200 }));
    const list = (await get('/api/v1/releases?channel=beta')).body.releases;
    expect(list[0]).toMatchObject({ tag: 'v3.0.0-rc.2', verified: false, issues: ['files changed since validation'] });
    expect((await get('/api/v1/releases/latest')).res.status).toBe(404);
    expect((await get('/api/v1/downloads?os=windows')).res.status).toBe(404);
  });
  it('sends the token only when one is configured', async () => {
    await worker.fetch(new Request('https://site.test/api/v1/releases'), { ...env, GITHUB_TOKEN: 't0k' }, ctx);
    const headers = upstream.mock.calls[0][1].headers;
    expect(headers.Authorization).toBe('Bearer t0k');
  });
});
