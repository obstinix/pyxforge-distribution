// The documentation against the data it is made from. What a page shows is generated from PyxForge's
// source and checked when the site is built; these tests check what a build would not notice.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import cli from '../src/data/cli.json';
import graph from '../src/data/graph.json';
import reference from '../src/data/reference.json';
import releases from '../src/data/releases.json';
import sheets from '../src/data/sheets.json';
import { block } from '../src/lib/blocks';
import { CONFIG } from '../src/lib/config-keys';
import { DIAGRAMS } from '../src/lib/diagrams';
import { SECTIONS } from '../src/lib/docs-order';
import { render } from '../src/lib/markdown';

const dir = new URL('../src/content/docs/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.md'));
const text = new Map(files.map((f) => [f.slice(0, -3), readFileSync(new URL(f, dir), 'utf8').replace(/\r\n/g, '\n').replace(/^---[\s\S]*?---/, '')]));
const generated = (body: string) => body.replace(/^\{\{(\w+)(?::(.+?))?\}\}$/gm, (_, name: string, arg = '') => (name === 'shot' ? '' : (block(name, arg).match(/<h[23] id="[^"]+"/g) ?? []).join('')));
const ids = new Map([...text].map(([slug, body]) => {
  const own = render(body).headings.map((h) => h.id);
  return [slug, new Set([...own, ...[...generated(body).matchAll(/<h[23] id="([^"]+)"/g)].map((m) => m[1])])];
}));

describe('documentation', () => {
  it('has exactly the pages that are listed', () => {
    expect([...text.keys()].sort()).toEqual(SECTIONS.flatMap((s) => [...s.pages]).sort());
  });

  it('links only to pages and headings that exist', () => {
    const others = new Set(['', 'download', 'releases', 'docs', 'explore']);
    for (const [page, body] of text)
      for (const [, href] of body.matchAll(/\]\((\/[^)]*|#[^)]*)\)/g)) {
        const [path, hash] = href.split('#');
        const slug = path.startsWith('/docs/') ? path.slice(6) : path ? null : page;
        if (slug === null) expect(others, `${page} → ${href}`).toContain(path.slice(1));
        else {
          expect([...text.keys()], `${page} → ${href}`).toContain(slug);
          if (hash) expect([...ids.get(slug)!], `${page} → ${href}`).toContain(hash);
        }
      }
  });

  it('shows only pictures that exist, in both designs', () => {
    for (const [page, body] of text) for (const [, name] of body.matchAll(/\{\{shot:\s*([\w-]+)/g)) for (const t of ['source', 'binary']) expect(existsSync(new URL(`../src/assets/shots/${name}-${t}.webp`, import.meta.url)), `${page}: ${name}-${t}`).toBe(true);
  });

  it('writes no release data into a page by hand', () => {
    for (const [page, body] of text) expect(body, page).not.toMatch(/3\.1\.0-beta|PyxForge-Beta-Windows|[0-9a-f]{64}/);
  });

  it('writes no app shortcut by hand outside the lists of fixed keys', () => {
    // A shortcut that can change is written {{key:…}}. Ctrl+Shift+C and V are the terminal's own.
    for (const [page, body] of text) for (const [, k] of body.matchAll(/`(Ctrl\+Shift\+[^`]+)`/g)) expect(['Ctrl+Shift+C', 'Ctrl+Shift+V'], `${page}: ${k}`).toContain(k);
  });
});

describe('reference', () => {
  it('describes every key of pyxforge.toml, and none that is gone', () => {
    expect(Object.keys(CONFIG).sort()).toEqual(reference.config.map((k) => `${k.table} ${k.key}`).sort());
    const page = text.get('pyxforge-toml')!;
    for (const t of new Set(reference.config.map((k) => k.table))) expect(page).toContain(`{{config:${t}}}`);
  });
  it('has a section, its help and an example for every command of the command line', () => {
    const page = text.get('cli')!;
    for (const c of reference.cli) {
      expect(page).toContain(`## pyxforge ${c.name}\n`);
      expect(page).toContain(`{{help:${c.name}}}`);
    }
  });
  it('has every page of the settings', () => {
    const page = text.get('settings')!;
    for (const p of reference.settings) if (p.id !== 'about') expect(page).toContain(`{{settings:${p.id}}}`);
  });
  it('was made from one published release', () => {
    // A newer release may be out before the documentation is made again: the site then says so.
    expect(releases.releases.map((r) => r.tag)).toContain(reference.tag);
    expect(graph.tag).toBe(reference.tag);
    expect(cli.version).toBe(reference.tag.slice(1));
    expect(new Set([reference.commit, graph.commit, sheets.commit, cli.commit]).size).toBe(1);
  });
  it('holds no personal paths', () => {
    expect(JSON.stringify([cli, reference, graph])).not.toMatch(/Users\\\\\\\\(?!<)|\/home\/[a-z]/);
  });
});

describe('graph data', () => {
  it('is whole: every link joins two packages, every package has its sheets', () => {
    expect(graph.nodes).toHaveLength(graph.totals.packages);
    expect(graph.links).toHaveLength(graph.totals.links);
    for (const [a, b] of graph.links) expect(graph.nodes[a] && graph.nodes[b] && a !== b).toBe(true);
    graph.nodes.forEach((n, i) => expect(sheets.sheets[i], n.path).toHaveLength(n.files.length));
    expect(graph.nodes.reduce((s, n) => s + n.files.length, 0)).toBe(graph.totals.files);
  });
  it('compiles in an order: a package comes after everything it uses', () => {
    for (const [a, b] of graph.links) expect(graph.nodes[a].level).toBeGreaterThan(graph.nodes[b].level);
  });
});

describe('diagrams and Markdown', () => {
  it('join sheets that exist', () => {
    for (const d of Object.values(DIAGRAMS)) for (const [a, b] of d.links) expect(d.sheets.map((s) => s.id)).toEqual(expect.arrayContaining([a, b]));
  });
  it('shows raw HTML as text', () => expect(render('<script>x</script>').html).not.toContain('<script'));
});
