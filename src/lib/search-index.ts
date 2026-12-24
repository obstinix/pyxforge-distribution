// What the search looks through, made from the same data as the pages: src/pages/search.json.ts writes it
// when the site is built.
import graph from '../data/graph.json';
import reference from '../data/reference.json';
import type { Entry } from '../ui/search';
import type { Doc } from './docs';
import { esc } from './highlight';
import { slug } from './markdown';
import { to } from './url';

/** The words of a text, each once, those it uses most first. Words that every text has are left out. */
const EVERY = new Set('the and for with that this from are its not you can has have was were will when what which where who how why but all any one two into out own same than then them they their there here also only more most less over under each both does done use used uses using your yours our nor per via see set such'.split(' '));
function words(text: string, known: string): string {
  const count = new Map<string, number>();
  for (const [w] of text.toLowerCase().matchAll(/[a-z0-9][a-z0-9.+_-]*[a-z0-9]/g)) if (w.length > 2 && w.length < 26 && !EVERY.has(w)) count.set(w, (count.get(w) ?? 0) + 1);
  return [...count].filter(([w]) => !known.toLowerCase().includes(w)).sort((a, b) => b[1] - a[1]).map(([w]) => ` ${w}`).join('');
}

/** @param docs the pages of the documentation, or as much of them as is needed here */
export function index(docs: Pick<Doc, 'title' | 'summary' | 'path' | 'headings' | 'text'>[]): Entry[] {
  const out: Entry[] = [
    { k: 'Page', t: 'Download', u: to('/download'), w: 'Windows installer, SHA-256, SmartScreen, requirements, Linux, macOS' },
    { k: 'Page', t: 'Documentation', u: to('/docs'), w: 'Guides, reference and help' },
    { k: 'Page', t: 'Tour', u: to('/tour'), w: 'Edit, build, boot and debug, with pictures of the app' },
    { k: 'Page', t: 'Explore the source', u: to('/explore'), w: 'The graph of every package' },
    { k: 'Page', t: 'Releases', u: to('/releases'), w: 'What changed, changelog, fixed, known limits' },
    { k: 'Page', t: 'Credits', u: to('/credits'), w: 'Who made it, special thanks, what it is built with, names and logos' },
    { k: 'Page', t: 'PyxForge, the home page', u: to('/'), w: 'What it is' },
    { k: 'Page', t: 'Try it here', u: to('/#desk'), w: 'Change a boot sector, build it, and boot it in a small machine in the page' },
  ];
  for (const d of docs) {
    out.push({ k: 'Doc', t: d.title, u: to(d.path), w: d.summary, b: words(d.text, `${d.title} ${d.summary}`) });
    for (const h of d.headings) if (h.depth === 2 && !/^pyxforge /.test(h.text)) out.push({ k: 'Doc', t: h.text, u: `${to(d.path)}#${h.id}`, w: `In ${d.title}` });
  }
  for (const c of reference.cli) out.push({ k: 'CLI', t: `pyxforge ${c.name}`, u: `${to('/docs/cli')}#pyxforge-${c.name}`, w: c.summary });
  for (const c of reference.commands as { id: string; title: string; category: string; keys?: string }[]) {
    if (/^(panel\..*\.to\.|prefs\.(theme|accent)\.|settings\.)/.test(c.id)) continue;
    out.push({ k: 'Command', t: c.title, u: `${to('/docs/commands')}#${slug(c.category)}`, w: c.category, ...(c.keys ? { x: c.keys } : {}) });
  }
  for (const p of reference.settings) if (p.id !== 'about') for (const s of p.settings) out.push({ k: 'Setting', t: s.title, u: `${to('/docs/settings')}#${slug(p.title)}`, w: ((s as { description?: string }).description ?? '').slice(0, 110) });
  for (const k of reference.config) out.push({ k: 'Key', t: k.key, u: `${to('/docs/pyxforge-toml')}#${slug(esc(k.table))}`, w: k.table });
  for (const n of graph.nodes) out.push({ k: 'Package', t: n.path, u: `${to('/explore')}#${n.path}`, w: n.about });
  return out;
}
