// Build-time syntax colouring for the editor panel: NASM assembly, TOML, Markdown and NASM's
// listing. Each line becomes HTML with a few token classes; nothing runs in the browser.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const span = (cls: string, s: string) => `<span class="t-${cls}">${esc(s)}</span>`;

const REG = /^(?:[abcd][xlh]|[sd]i|[sb]p|[cdefgs]s|ip)$/i;
const DIR = /^(?:bits|org|times|db|dw|dd|dq|equ|section|global|extern)$/i;

function nasm(line: string): string {
  const semi = line.indexOf(';');
  const code = semi >= 0 ? line.slice(0, semi) : line;
  const comment = semi >= 0 ? line.slice(semi) : '';
  let out = '';
  // labels at the start of a line
  const lab = /^(\s*)([.A-Za-z_$][\w.$]*:)/.exec(code);
  let rest = code;
  if (lab) {
    out += esc(lab[1]) + span('label', lab[2]);
    rest = code.slice(lab[0].length);
  }
  let first = !lab || !rest.trim() ? !lab : true;
  out += rest.replace(/("[^"]*"|'[^']*')|(\$\$|\$)|(0x[0-9a-f]+|\b\d+\b)|([.A-Za-z_][\w.]*)|(\s+)|([^\s\w"'$]+)/gi, (m, str, dol, num, word, ws, punct) => {
    if (str) return span('str', str);
    if (dol) return span('num', dol);
    if (num) return span('num', num);
    if (ws) return ws;
    if (punct) return esc(punct);
    if (word) {
      if (first) {
        first = false;
        return DIR.test(word) ? span('dir', word) : span('op', word);
      }
      if (REG.test(word)) return span('reg', word);
      if (DIR.test(word)) return span('dir', word);
      return span('ref', word);
    }
    return esc(m);
  });
  return out + (comment ? span('com', comment) : '');
}

function toml(line: string): string {
  if (/^\s*#/.test(line)) return span('com', line);
  if (/^\s*\[/.test(line)) return span('label', line);
  const kv = /^(\s*)([\w.-]+)(\s*=\s*)(.*)$/.exec(line);
  if (!kv) return esc(line);
  const val = kv[4].replace(/("[^"]*")|(\b\d+\b|true|false)|([^"\d]+)/g, (m, s, n) => (s ? span('str', s) : n ? span('num', n) : esc(m)));
  return esc(kv[1]) + span('key', kv[2]) + esc(kv[3]) + val;
}

function markdown(line: string): string {
  if (/^#/.test(line)) return span('label', line);
  if (/^```/.test(line)) return span('com', line);
  return esc(line).replace(/`([^`]+)`/g, '<span class="t-str">`$1`</span>');
}

function lst(line: string): string {
  // "   8 00000000 FA                          cli"
  const m = /^(\s*\d+)( [0-9A-F]{8})?( [0-9A-F\[\]()<>-]+)?(\s*)(.*)$/.exec(line);
  if (!m) return esc(line);
  return span('dim', m[1]) + (m[2] ? span('num', m[2]) : '') + (m[3] ? span('ref', m[3]) : '') + esc(m[4]) + nasm(m[5]);
}

export type Lang = 'nasm' | 'toml' | 'md' | 'lst' | 'text';

export function highlight(src: string, lang: Lang): string[] {
  const lines = src.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n');
  const f = lang === 'nasm' ? nasm : lang === 'toml' ? toml : lang === 'md' ? markdown : lang === 'lst' ? lst : esc;
  return lines.map((l) => f(l) || ' ');
}
