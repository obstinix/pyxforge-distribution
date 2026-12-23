import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { render } from '../src/lib/markdown';

const dir = new URL('../src/content/docs/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.md'));
const pages = new Map(files.map((f) => [`/docs/${f.slice(0, -3)}`, render(readFileSync(new URL(f, dir), 'utf8').replace(/^---[\s\S]*?---/, ''))]));

describe('documentation', () => {
  it('links only to pages and headings that exist', () => {
    const known = new Set([...pages.keys(), '/download', '/releases', '/docs', '/']);
    for (const [page, { html }] of pages)
      for (const [, href] of html.matchAll(/href="(\/[^"]*|#[^"]*)"/g)) {
        const [path, hash] = href.split('#');
        if (path) expect(known, `${page} → ${href}`).toContain(path);
        if (hash) expect(pages.get(path || page)!.headings.map((h) => h.id), `${page} → ${href}`).toContain(hash);
      }
  });
  it('writes no release data into a page by hand', () => {
    for (const f of files) expect(readFileSync(new URL(f, dir), 'utf8'), f).not.toMatch(/3\.1\.0-beta|PyxForge-Beta-Windows|[0-9a-f]{64}/);
  });
  it('shows raw HTML as text', () => expect(render('<script>x</script>').html).not.toContain('<script'));
});
