// What the search looks through, made at build time from the same data as the pages.
import graph from '../data/graph.json';
import reference from '../data/reference.json';
import { docs } from '../lib/docs';
import { esc } from '../lib/highlight';
import { slug } from '../lib/markdown';
import { to } from '../lib/url';

export const GET = () => {
  const out: { k: string; t: string; u: string; w?: string; x?: string }[] = [
    { k: 'Page', t: 'Download', u: to('/download'), w: 'Windows installer, SHA-256, SmartScreen, requirements, Linux' },
    { k: 'Page', t: 'Documentation', u: to('/docs'), w: 'Guides, reference and help' },
    { k: 'Page', t: 'Tour', u: to('/tour'), w: 'Edit, build, boot and debug, with pictures of the app' },
    { k: 'Page', t: 'Explore the source', u: to('/explore'), w: 'The graph of every package' },
    { k: 'Page', t: 'Releases', u: to('/releases'), w: 'What changed, changelog, fixed, known limits' },
    { k: 'Page', t: 'Home', u: to('/'), w: 'What PyxForge is' },
  ];
  for (const d of docs) {
    out.push({ k: 'Doc', t: d.title, u: to(d.path), w: d.summary });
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
  return new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json' } });
};
