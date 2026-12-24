// The documentation: one Markdown file per topic in src/content/docs. A page can hold
//   {{version}} {{file}} {{size}}            the current release, from its data
//   {{documented}}                           the release this documentation was made from
//   {{key:build.run}} {{cmd:build.run}}      a command's shortcut or name, from PyxForge's source
//   {{run:build}} {{config:[qemu]}} …        on a line of its own: a block of src/lib/blocks.ts
//   {{shot:debug | what it shows | caption}} on a line of its own: a picture of the app
import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';
import graph from '../data/graph.json';
import { block, inline } from './blocks';
import { SECTIONS } from './docs-order';
import { esc } from './highlight';
import { render, type Heading } from './markdown';
import { documented, installer, size, version } from './site';

export interface Doc {
  slug: string;
  path: string;
  section: string;
  title: string;
  summary: string;
  html: string;
  headings: Heading[];
  /** The packages it describes. */
  packages: { path: string; group: string }[];
  /** The words of the page, for the search. */
  text: string;
}

const files = import.meta.glob<string>('../content/docs/*.md', { query: '?raw', import: 'default', eager: true });
const shots = import.meta.glob<{ default: ImageMetadata }>('../assets/shots/*.webp', { eager: true });

async function shot(arg: string): Promise<string> {
  const [name, alt, caption] = arg.split('|').map((s) => s.trim());
  if (!alt) throw new Error(`docs: the picture ${name} needs a description`);
  const imgs = await Promise.all(
    ['source', 'binary'].map(async (t) => {
      const src = shots[`../assets/shots/${name}-${t}.webp`]?.default;
      if (!src) throw new Error(`docs: no picture ${name}-${t}`);
      const i = await getImage({ src, widths: [640, 960, 1440, src.width], quality: 82 });
      return { ratio: src.width / src.height, html: `<img class="in-${t}" src="${i.src}" srcset="${i.srcSet.attribute}" sizes="(max-width: 800px) 94vw, 46rem" width="${src.width}" height="${src.height}" alt="${esc(alt)}" loading="lazy" decoding="async">` };
    }),
  );
  return `<figure class="shot"><button type="button" class="pic" style="--ratio:${imgs[0].ratio}" data-chars-pic data-zoom aria-label="Enlarge: ${esc(alt)}">${imgs.map((i) => i.html).join('')}</button>${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;
}

async function load(slug: string, section: string): Promise<Doc> {
  const raw = files[`../content/docs/${slug}.md`];
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(raw ?? '');
  if (!m) throw new Error(`docs: ${slug}.md is missing or has no front matter`);
  const meta = Object.fromEntries(m[1].split(/\r?\n/).map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim().replace(/^"(.*)"$/, '$1')]));
  const blocks: string[] = [];
  const hold = (html: string) => `@@${blocks.push(html) - 1}@@`;
  let body = m[2]
    .replaceAll('{{version}}', version ?? 'the current version')
    .replaceAll('{{documented}}', documented)
    .replaceAll('{{file}}', installer?.name ?? 'the-installer.exe')
    .replaceAll('{{size}}', size ?? 'size on GitHub');
  for (const [all, name, arg] of [...body.matchAll(/^\{\{(\w+)(?::(.+?))?\}\}$/gm)]) body = body.replace(all, () => `\n${name === 'shot' ? hold('') : hold(block(name, arg ?? ''))}\n`);
  // Pictures are made last, because they take a moment: find them again by their place.
  let n = -1;
  const wanted = [...m[2].matchAll(/^\{\{(\w+)(?::(.+?))?\}\}$/gm)].filter((x) => !['version', 'documented', 'file', 'size'].includes(x[1]));
  for (const [, name, arg] of wanted) {
    n++;
    if (name === 'shot') blocks[n] = await shot(arg);
  }
  body = body.replace(/\{\{(\w+):([^}|]+)\}\}/g, (_, name: string, arg: string) => hold(inline(name, arg)));
  const { html } = render(body, 0, blocks);
  if (/\{\{\w+:|@@\d/.test(html)) throw new Error(`docs: something in ${slug}.md was not filled in`);
  const headings = [...html.matchAll(/<h([23]) id="([^"]+)" class="heading">([\s\S]*?)<\/h\1>/g)].map((h) => ({ depth: Number(h[1]), id: h[2], text: h[3].replace(/<a class="anchor"[\s\S]*?<\/a>/, '').replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') }));
  const packages = (meta.packages ?? '').split(',').map((p) => p.trim()).filter(Boolean).map((p) => {
    const n = graph.nodes.find((x) => x.path === `internal/${p}` || x.path === p);
    if (!n) throw new Error(`docs: ${slug}.md names a package that does not exist: ${p}`);
    return { path: n.path, group: n.group };
  });
  const text = html.replace(/<(svg|script|pre)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&\w+;/g, ' ').replace(/\s+/g, ' ');
  return { slug, path: `/docs/${slug}`, section, title: meta.title, summary: meta.summary, html, headings, packages, text };
}

export const sections = await Promise.all(SECTIONS.map(async (s) => ({ title: s.title, pages: await Promise.all(s.pages.map((p) => load(p, s.title))) })));
export const docs: Doc[] = sections.flatMap((s) => s.pages);
