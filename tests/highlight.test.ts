// The colours of code. In the editor on the home page they are made from whatever somebody types, so the text
// under them has to stay exactly what it is, and nothing in it may become a part of the page.
import { describe, expect, it } from 'vitest';
import { highlight } from '../src/lib/highlight';

const LANGUAGES = ['nasm', 'toml', 'c', 'json', ''];
const plain = (html: string) => html.replace(/<span class="t-[a-z]+">|<\/span>/g, '');
const read = (html: string) => plain(html).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

describe('the colours of code', () => {
  it('leave the text as it is, whatever it is', () => {
    const pieces = ['<', '>', '&', '"', "'", '`', ';', '#', '//', '/*', '*/', '\\', '\n', '\t', ' ', '<b>', '</pre>', '<img src=x onerror=alert(1)>', '&lt;', '&#39;', 'mov ax, 1', 'db "a', "'x", '[a.b]', 'k = "v"', '"""', "'''", '0x7c00', '$-$$', 'ü', '\u{1f600}', '%include', '{', '}', ':', '0'];
    let seed = 11;
    const random = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000) * n);
    for (let i = 0; i < 1500; i++) {
      const text = Array.from({ length: 1 + random(9) }, () => pieces[random(pieces.length)]).join(random(2) ? ' ' : '');
      for (const lang of LANGUAGES) {
        const html = highlight(text, lang);
        expect(plain(html), `${lang}: ${JSON.stringify(text)}`).not.toMatch(/[<>]/);
        expect(read(html), lang).toBe(text);
      }
    }
  });
  it('are quick enough to follow somebody who types', () => {
    const text = '    mov ax, 0x10 ; "a comment" with \'quotes\'\n'.repeat(900);
    const from = performance.now();
    for (const lang of LANGUAGES) highlight(text, lang);
    highlight(`"${'\\"'.repeat(20000)}`, 'c');
    highlight('"'.repeat(20000), 'toml');
    expect(performance.now() - from).toBeLessThan(1500);
  });
});
