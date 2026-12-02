import { describe, expect, it } from 'vitest';
import { compare, sizeText, type CRelease } from '../src/lib/compare';

const rel = (tag: string, at: string, files: [string, number][]): CRelease => ({
  tag,
  version: tag.slice(1),
  channel: 'beta',
  channelName: 'Beta',
  publishedAt: at,
  verified: true,
  commit: '',
  files: files.map(([n, size]) => ({ key: n.split(tag.slice(1)).join('{v}'), name: n, size })),
});

describe('compare', () => {
  const a = rel('v1.0', '2026-10-01T00:00:00Z', [['app-1.0.exe', 2048], ['SHA256SUMS.txt', 100], ['old.txt', 5]]);
  const b = rel('v1.1', '2026-10-06T00:00:00Z', [['app-1.1.exe', 4096], ['SHA256SUMS.txt', 100], ['new-1.1.zip', 1048576]]);
  it('matches files across versions and labels each change', () => {
    const c = compare(a, b);
    expect(c.days).toBe(5);
    const by = Object.fromEntries(c.rows.map((r) => [r.name, r.tag]));
    expect(by).toEqual({ 'app-1.1.exe': 'resized', 'SHA256SUMS.txt': 'same', 'old.txt': 'gone', 'new-1.1.zip': 'new' });
    expect(c.rows.find((r) => r.name === 'app-1.1.exe')!.detail).toBe('2.0 KB → 4.0 KB (+2.0 KB)');
  });
  it('orders the code comparison oldest first whichever way it is asked', () => {
    const c = compare(b, a);
    expect(c.days).toBe(-5);
    expect([c.older.tag, c.newer.tag]).toEqual(['v1.0', 'v1.1']);
  });
  it('formats sizes', () => {
    expect([sizeText(512), sizeText(1536), sizeText(3 * 1048576)]).toEqual(['512 B', '1.5 KB', '3.0 MB']);
  });
});
