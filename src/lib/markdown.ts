// Markdown to HTML at build time, for the docs and the changelog. Raw HTML in the source is shown
// as text, images are dropped, and every internal link goes through to().
import { Marked, type Tokens } from 'marked';
import { esc, highlight, whole } from './highlight';
import { to } from './url';

export interface Heading {
  id: string;
  text: string;
  depth: number;
}

const plain = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export const slug = (s: string) => plain(s).toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-');

/** A table that stays a table to a screen reader when a phone lays its rows out as blocks. */
export function tableHtml(name: string, head: string[], rows: string[][]): string {
  const headed = head.some(Boolean);
  const top = headed ? `<thead role="rowgroup"><tr role="row">${head.map((h) => `<th role="columnheader">${esc(h)}</th>`).join('')}</tr></thead>` : '';
  const body = rows.map((r) => `<tr role="row">${r.map((c, i) => `<td role="cell"${i > 1 && head[i] ? ` data-label="${esc(head[i])}"` : ''}${c === '–' ? ' class="none"' : ''}>${c}</td>`).join('')}</tr>`).join('');
  return `<div class="table" data-cols="${head.length}" tabindex="0" role="region" aria-label="${esc(name)}"><table role="table">${top}<tbody role="rowgroup">${body}</tbody></table></div>`;
}

/** A window with text in it. `beside` is finished HTML that stands beside its tab. */
export const textWindow = (name: string, beside: string, code: string): string =>
  `<div class="win code"><div class="win-top"><div class="win-tab"><span>${esc(name)}</span></div>${beside}</div><pre class="win-body" tabindex="0"><code>${code}</code></pre></div>`;

/** One code block with its copy button (the button is shown only when scripts run). */
export function codeBlock(code: string, lang: string, name = { sh: 'Shell', powershell: 'PowerShell', toml: 'pyxforge.toml', nasm: 'Assembly', c: 'C', json: 'JSON' }[lang]): string {
  if (!name) throw new Error(`docs: what is a block of ${lang} called?`);
  return textWindow(name, '<button type="button" class="text-btn copy" data-copy hidden><span data-label>Copy</span></button>', highlight(code, lang));
}

/** Markdown to HTML. blocks are finished pieces of HTML, put in for lines that read @@0@@, @@1@@ … */
export function render(markdown: string, shift = 0, blocks: string[] = []): { html: string; headings: Heading[] } {
  const headings: Heading[] = [];
  const md = new Marked({
    gfm: true,
    renderer: {
      html: ({ text }) => esc(text),
      image: ({ text }) => esc(text),
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        const d = Math.min(6, depth + shift);
        let id = slug(inner);
        while (headings.some((h) => h.id === id)) id += '-2';
        headings.push({ id, text: plain(inner), depth: d });
        return `<h${d} id="${id}" class="heading"><a class="anchor" href="#${id}" aria-label="Link to ${esc(plain(inner))}">#</a>${inner}</h${d}>\n`;
      },
      link({ href, tokens }) {
        const label = this.parser.parseInline(tokens);
        if (/^https?:/i.test(href)) return `<a href="${esc(href)}" rel="noopener">${label}</a>`;
        if (href.startsWith('#')) return `<a href="${esc(href)}">${label}</a>`;
        return href.startsWith('/') ? `<a href="${esc(to(href))}">${label}</a>` : label;
      },
      // ```sh, or ```text Folders where the language does not say what it is.
      code({ text, lang }: Tokens.Code) {
        const [language, ...name] = (lang ?? '').split(' ');
        return codeBlock(text, language, ...(name.length ? [name.join(' ')] : []));
      },
      table(t) {
        const section = headings.at(-1)?.text;
        const name = `${section ? `${section}: ` : ''}${t.header.map((h) => plain(h.text)).filter(Boolean).join(', ') || 'details'}`;
        const headed = t.header.some((h) => h.text.trim());
        return `${tableHtml(name, headed ? t.header.map((h) => plain(h.text)) : t.header.map(() => ''), t.rows.map((r) => r.map((c) => whole(this.parser.parseInline(c.tokens)))))}\n`;
      },
    },
  });
  const html = (md.parse(markdown, { async: false }) as string).replace(/<p>@@(\d+)@@<\/p>/g, (_, i) => blocks[Number(i)]).replace(/@@(\d+)@@/g, (_, i) => blocks[Number(i)]);
  // Short code is one word: it goes to the next line whole.
  return { html: html.replace(/<code>([^<\n]{1,30})<\/code>/g, '<code class="nw">$1</code>'), headings };
}
