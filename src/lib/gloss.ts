// Short definitions for the few terms a visitor who is not a systems programmer will stop at.
// `glossSplit` cuts a sentence into plain text and glossed terms, first occurrence only.
export const GLOSSARY: Record<string, string> = {
  cgo: 'Go’s bridge to C code. PyxForge itself never uses it; Fyne does, only to reach the graphics driver.',
  QMP: 'The QEMU Machine Protocol: a JSON channel PyxForge uses to start, pause, reset and query the virtual machine.',
  'GDB/MI': 'GDB’s machine interface: structured replies a program can read, instead of the text GDB prints for people.',
};

export type Part = { text: string; def?: string };

const terms = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const re = new RegExp(`(?<![\\w/])(${terms.map(esc).join('|')})(?![\\w/])`, 'g');

export function glossSplit(text: string): Part[] {
  const out: Part[] = [];
  const seen = new Set<string>();
  let last = 0;
  for (const m of text.matchAll(re)) {
    const t = m[1];
    if (seen.has(t)) continue;
    seen.add(t);
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: t, def: GLOSSARY[t] });
    last = m.index! + t.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
