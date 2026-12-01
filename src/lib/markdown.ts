// Release notes are Markdown written on GitHub. They are rendered at build time; any raw HTML
// in them is shown as text, never inserted, and links to other sites are marked as external.
import { Marked } from 'marked';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const md = new Marked({
  gfm: true,
  renderer: {
    html({ text }) {
      return esc(text);
    },
    link({ href, tokens }) {
      const label = this.parser.parseInline(tokens);
      const safe = /^(https?:|mailto:|#|\/)/i.test(href) ? href : '#';
      const ext = /^https?:/i.test(safe) ? ' rel="noopener noreferrer"' : '';
      return `<a href="${esc(safe)}"${ext}>${label}</a>`;
    },
    image({ text }) {
      return esc(text); // no remote images in notes
    },
  },
});

/** Notes as HTML; the leading "# Title" line is dropped (the page shows the release name). */
export function renderNotes(markdown: string): string {
  const body = markdown.replace(/^\s*#\s[^\n]*\n/, '');
  return md.parse(body, { async: false }) as string;
}
