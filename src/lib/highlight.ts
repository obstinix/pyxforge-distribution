// Build-time colouring for the few languages the docs use, in the colours the app itself uses for them
// (tokens.css). Nothing runs in the browser.
/** An option such as --json in running text is code, and one word. What is code already stays as it is. */
export const whole = (html: string) => html.replace(/(<code[\s\S]*?<\/code>|<[^>]+>)|(^|[\s([])(--?[a-z][\w-]*)/g, (_, skip, before, flag) => skip ?? `${before}<code class="nw">${flag}</code>`);
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const RULES: Record<string, RegExp> = {
  nasm: /(?<com>;.*$)|(?<str>"[^"\n]*"|'[^'\n]*')|(?<att>^[ \t]*[.\w]+:)|(?<key>^[ \t]*(?:bits|org|times|db|dw)\b)|(?<con>\b(?:[abcd][lhx]|[sd]i|[sb]p|[cdefgs]s|ip)\b)|(?<num>\b(?:0x[0-9a-f]+|\d+)\b)/gm,
  c: /(?<com>\/\/.*$|\/\*[\s\S]*?\*\/)|(?<str>"[^"\n]*"|<[\w.]+>)|(?<key>^#\w+|\b(?:int|char|void|return|static|struct|for|if|const)\b)|(?<con>\b\w+(?=\())|(?<num>\b\d+\b)/gm,
  json: /(?<att>"[^"\n]*"(?=\s*:))|(?<str>"[^"\n]*")|(?<num>\b\d[\d.]*\b)|(?<con>\b(?:true|false|null)\b)/gm,
  toml: /(?<com>#.*$)|(?<str>"[^"\n]*")|(?<key>^[ \t]*\[[^\]\n]+\])|(?<att>^[ \t]*[\w.-]+(?=\s*=))|(?<num>\b\d+\b)|(?<con>\b(?:true|false)\b)/gm,
  sh: /(?<com>(?:^|(?<=\s))#.*$)|(?<str>"[^"\n]*")|(?<key>^[ \t]*(?:\.\/)?(?:pyxforge|git|go|cd|sudo|gdb|gh|chmod|staticcheck|gofmt)\b)|(?<num>(?<=\s)--?[A-Za-z][\w-]*)/gm,
  powershell: /(?<com>(?:^|(?<=\s))#.*$)|(?<str>"[^"\n]*"|(?<=\s)\.\\\S+)|(?<key>^[ \t]*(?:pyxforge|winget|gh|go|git|Get-FileHash)\b)|(?<num>(?<=\s)--?[A-Za-z][\w-]*)|(?<con>\bSHA256\b)/gm,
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
