// Build-time colouring for the few languages the docs use. Only comments, strings, keys and
// numbers are marked: enough to find your way, and nothing runs in the browser.
/** An option such as --json is one word: it never breaks after its dashes. */
export const whole = (html: string) => html.replace(/(^|[\s([])(--?[a-z][\w-]*)/g, '$1<span class="nw">$2</span>');
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const RULES: Record<string, RegExp> = {
  nasm: /(?<com>;.*$)|(?<str>"[^"\n]*"|'[^'\n]*')|(?<key>^\s*[.\w]+:|^\s*(?:bits|org|times|db|dw)\b)|(?<num>\b(?:0x[0-9a-f]+|\d+)\b)/gm,
  c: /(?<com>\/\/.*$|\/\*[\s\S]*?\*\/)|(?<str>"[^"\n]*"|<[\w.]+>)|(?<key>^#\w+|\b(?:int|char|void|return|static|struct|for|if|const)\b)|(?<num>\b\d+\b)/gm,
  json: /(?<key>"[^"\n]*"(?=\s*:))|(?<str>"[^"\n]*")|(?<num>\b(?:\d+|true|false|null)\b)/gm,
  toml: /(?<com>#.*$)|(?<str>"[^"\n]*")|(?<key>^\s*\[[^\]\n]+\]|^\s*[\w.-]+(?=\s*=))|(?<num>\b(?:\d+|true|false)\b)/gm,
  sh: /(?<com>(?:^|(?<=\s))#.*$)|(?<str>"[^"\n]*")|(?<key>^\s*(?:\.\/)?(?:pyxforge|git|go|cd|sudo|gdb|gh|chmod|staticcheck|gofmt)\b)/gm,
  powershell: /(?<com>(?:^|(?<=\s))#.*$)|(?<str>"[^"\n]*")|(?<key>^\s*(?:pyxforge|winget|gh|go|git|Get-FileHash)\b)/gm,
};

export function highlight(code: string, lang: string): string {
  const re = RULES[lang];
  if (!re) return esc(code);
  let out = '';
  let at = 0;
  for (const m of code.matchAll(re)) {
    const kind = Object.entries(m.groups!).find(([, v]) => v !== undefined)![0];
    out += esc(code.slice(at, m.index)) + `<span class="t-${kind}">${esc(m[0])}</span>`;
    at = m.index + m[0].length;
  }
  return out + esc(code.slice(at));
}
