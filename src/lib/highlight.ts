// Build-time colouring for the few languages the docs use. Only comments, strings, keys and
// numbers are marked: enough to find your way, and nothing runs in the browser.
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const RULES: Record<string, RegExp> = {
  toml: /(?<com>#.*$)|(?<str>"[^"\n]*")|(?<key>^\s*\[[^\]\n]+\]|^\s*[\w.-]+(?=\s*=))|(?<num>\b(?:\d+|true|false)\b)/gm,
  sh: /(?<com>(?:^|(?<=\s))#.*$)|(?<str>"[^"\n]*")|(?<key>^\s*(?:pyxforge|git|go|cd|sudo|gdb|gh)\b)/gm,
  powershell: /(?<com>(?:^|(?<=\s))#.*$)|(?<str>"[^"\n]*")|(?<key>^\s*(?:pyxforge|winget|gh|Get-FileHash)\b)/gm,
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
