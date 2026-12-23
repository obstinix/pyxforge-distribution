// The documentation: one Markdown file per topic in src/content/docs, in this order. {{version}},
// {{file}} and {{size}} are filled in from the release data, so no page carries its own copy.
import { render, type Heading } from './markdown';
import { installer, size, version } from './site';

const ORDER = ['installation', 'requirements', 'getting-started', 'features', 'configuration', 'keyboard-shortcuts', 'troubleshooting', 'updating', 'uninstalling', 'faq'] as const;

export interface Doc {
  slug: string;
  path: string;
  title: string;
  summary: string;
  html: string;
  headings: Heading[];
}

const files = import.meta.glob<string>('../content/docs/*.md', { query: '?raw', import: 'default', eager: true });

export const docs: Doc[] = ORDER.map((slug) => {
  const raw = files[`../content/docs/${slug}.md`];
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(raw ?? '');
  if (!m) throw new Error(`docs: ${slug}.md is missing or has no front matter`);
  const meta = Object.fromEntries(m[1].split(/\r?\n/).map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]));
  const body = m[2]
    .replaceAll('{{version}}', version ?? 'the latest version')
    .replaceAll('{{file}}', installer?.name ?? 'the-installer.exe')
    .replaceAll('{{size}}', size ?? 'size on GitHub');
  return { slug, path: `/docs/${slug}`, title: meta.title, summary: meta.summary, ...render(body) };
});
