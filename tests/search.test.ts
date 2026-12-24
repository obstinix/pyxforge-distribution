// The search, over the index as the site has it: made here from the same Markdown and the same data.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SECTIONS } from '../src/lib/docs-order';
import { render } from '../src/lib/markdown';
import { index } from '../src/lib/search-index';
import { ASKED, find, marked, score } from '../src/ui/search';

const docs = SECTIONS.flatMap((s) => [...s.pages]).map((slug) => {
  const [, front, body] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(readFileSync(new URL(`../src/content/docs/${slug}.md`, import.meta.url), 'utf8'))!;
  const meta = (name: string) => new RegExp(`^${name}: *"?(.*?)"?\\r?$`, 'm').exec(front)![1];
  const { html, headings } = render(body.replace(/\{\{[^}]*\}\}/g, ' '));
  return { title: meta('title'), summary: meta('summary'), path: `/docs/${slug}`, headings, text: html.replace(/<pre[\s\S]*?<\/pre>/g, ' ').replace(/<[^>]+>/g, ' ') };
});
const all = index(docs);
const first = (q: string) => find(all, q, 20)[0]?.t;

describe('the search', () => {
  it('opens the right page with Enter: the first answer is the best one', () => {
    expect(first('install')).toBe('Installation');
    expect(first('uninstall')).toBe('Uninstalling');
    expect(first('boot sector')).toBe('Tutorial: boot your first sector');
    expect(first('pyxforge.toml')).toBe('pyxforge.toml');
    expect(first('terminal')).toBe('The terminal');
    expect(first('build')).toBe('Building');
    expect(first('qemu')).toBe('Debugging a guest in QEMU');
    expect(first('download')).toBe('Download');
    expect(first('language server')).toBe('Language servers');
    expect(first('pyxforge build')).toBe('pyxforge build');
    expect(first('building from source')).toBe('Building from source');
  });
  it('understands a whole question', () => {
    expect(first('how do i stop at the first instruction')).toBe('5. Stop at the first instruction');
    expect(first('How do I install it?')).toBe('Installation');
    expect(first('where are my settings')).toBe('Settings');
    expect(find(all, 'can i use it on macos', 20).map((e) => e.t)).toContain('Requirements');
    expect(first('what is pyxforge')).toBe('PyxForge, the home page');
    expect(first('is it free')).toBe('Is it free?');
    // No page has all of these words: then those that have most of them.
    expect(first('memory registers disassembly unicorn')).toBe('Debugging a guest in QEMU');
    expect(find(all, 'purple unicorn banana', 20)).toEqual([]);
    // Words that say nothing still count when there are no others.
    expect(find(all, 'the', 20).length).toBeGreaterThan(0);
  });
  it('has an answer to everything the search control types by itself, with that word in its title', () => {
    for (const q of ASKED) {
      const found = find(all, q, 20);
      expect(found.length, q).toBeGreaterThan(3);
      for (const w of q.split(' ')) expect(found[0].t.toLowerCase(), q).toContain(w);
    }
  });
  it('finds what a page says, not only what it is called, and shortcuts', () => {
    expect(find(all, 'macos', 20).map((e) => e.t)).toEqual(expect.arrayContaining(['Download', 'Requirements', 'Known limits']));
    expect(find(all, 'nasm', 20).length).toBeGreaterThan(5);
    expect(first('ctrl+shift+b')).toBe('Build');
  });
  it('finds nothing where there is nothing, and does not stumble over signs', () => {
    expect(find(all, 'xylophone', 20)).toEqual([]);
    expect(find(all, '   ', 20)).toEqual([]);
    for (const q of ['c++', '[', '(', '\\', '*', '.*', 'a+b', '$', '^the']) expect(() => find(all, q, 20), q).not.toThrow();
    expect(score({ t: 'Building', k: 'Doc' }, ['build', 'xylophone'])).toBe(0);
  });
  it('gives every answer once, with an address on this site', () => {
    const found = find(all, 'debug', 99);
    expect(new Set(found.map((e) => e.t + e.u)).size).toBe(found.length);
    for (const e of all) expect(e.u).toMatch(/^\/[a-z0-9]?/);
  });
  it('marks what was typed: at the beginning of a word, and no single letters', () => {
    const on = (t: string, q: string) => marked(t, q.split(' ')).filter(([, hit]) => hit).map(([part]) => part);
    expect(on('Debugging a guest in QEMU', 'debugging a guest in qemu')).toEqual(['Debugging', 'guest', 'in', 'QEMU']);
    expect(on('Tutorial: boot your first sector', 'boot sector')).toEqual(['boot', 'sector']);
    expect(on('The architecture', 'a guest')).toEqual([]);
    expect(on('internal/gdb', 'gdb')).toEqual(['gdb']);
    expect(marked('Building', ['x']).map(([p]) => p).join('')).toBe('Building');
  });
});
