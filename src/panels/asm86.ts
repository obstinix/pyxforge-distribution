// A small NASM for the boot sector on the home page: flat 16-bit binaries, with labels, local labels,
// expressions, times, equ, %define, %include and the instructions of i8086.ts. It goes over the source as
// often as it takes until no jump has to grow any more, as NASM does, chooses the encodings that NASM
// chooses, and says what is wrong in NASM's words. tests/asm86.test.ts compares it with NASM 3.01 itself.
import { BASES, BY_NAME, R16, R8, SEG, type Form, type Kind } from './i8086';

export interface Note {
  file: string;
  line: number;
  kind: 'error' | 'warning' | 'info';
  text: string;
}
export interface Built {
  /** Null when there were errors. */
  bytes: Uint8Array | null;
  notes: Note[];
  /** Where the first byte is meant to be. */
  org: number;
  /** Where the bytes of each line are, by their address in memory. */
  lines: { file: string; line: number; at: number; len: number }[];
  /** Labels and what they stand for. */
  symbols: Map<string, number>;
  /** The listing file, as NASM writes it. */
  listing: string;
}
export const say = (n: Note): string => `${n.file}:${n.line}: ${n.kind}: ${n.text}`;

class Fault extends Error {}
const SYNTAX = 'expression syntax error';
const COMBINATION = 'invalid combination of opcode and operands';
const MOST = 1 << 20;

// ---- words -------------------------------------------------------------------------------------------

interface Token {
  t: 'id' | 'num' | 'str' | 'op';
  text: string;
  v: number;
  bytes?: number[];
}
const op = (text: string): Token => ({ t: 'op', text, v: 0 });

const ESCAPES: Record<string, number> = { n: 10, r: 13, t: 9, a: 7, b: 8, v: 11, f: 12, e: 27 };
/** What stands between backquotes, where a backslash means something. */
function escaped(s: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== '\\') {
      out.push(...utf8(s[i]));
      continue;
    }
    const hex = /^x([0-9a-f]{1,2})/i.exec(s.slice(i + 1));
    const oct = /^[0-7]{1,3}/.exec(s.slice(i + 1));
    if (hex) out.push(parseInt(hex[1], 16)), (i += hex[0].length);
    else if (oct) out.push(parseInt(oct[0], 8) & 255), (i += oct[0].length);
    else if (++i < s.length) out.push(ESCAPES[s[i]] ?? s.charCodeAt(i) & 255);
  }
  return out;
}
const utf8 = (s: string): number[] => [...new TextEncoder().encode(s)];

/** A number in one of NASM's many notations, or null. */
function number(raw: string): number | null {
  const s = raw.toLowerCase().replace(/_/g, '');
  const as = (digits: string, base: number) => (digits && [...digits].every((d) => parseInt(d, 36) < base) ? parseInt(digits, base) : null);
  const front = /^0([xhdtoqby])(.*)$/.exec(s);
  if (front && !/h$/.test(s)) return as(front[2], { x: 16, h: 16, d: 10, t: 10, o: 8, q: 8, b: 2, y: 2 }[front[1]]!);
  if (/^\d[0-9a-f]*h$/.test(s)) return as(s.slice(0, -1), 16);
  if (/^[01]+[by]$/.test(s)) return as(s.slice(0, -1), 2);
  if (/^[0-7]+[oq]$/.test(s)) return as(s.slice(0, -1), 8);
  if (/^\d+[dt]?$/.test(s)) return as(s.replace(/[dt]$/, ''), 10);
  return null;
}

/** Cuts a line into words. What is wrong with it is told to `warn`. */
function words(line: string, warn: (text: string) => void): Token[] {
  const out: Token[] = [];
  for (let i = 0; i < line.length; ) {
    const c = line[i];
    if (c === ';') break;
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < line.length && line[j] !== c) j += c === '`' && line[j] === '\\' ? 2 : 1;
      const text = line.slice(i + 1, j);
      if (j >= line.length) {
        warn(`unterminated string (missing \`${c}') [-w+pp-open-string]`);
        out.push({ t: 'op', text: c, v: 0 });
        break;
      }
      const bytes = c === '`' ? escaped(text) : utf8(text);
      // As a number the first character is the lowest byte.
      out.push({ t: 'str', text, v: bytes.reduceRight((n, b) => n * 256 + b, 0), bytes });
      i = j + 1;
      continue;
    }
    const m = /^(\$?\d[\w.]*|\$\$|\$(?![A-Za-z._?])|\$?[A-Za-z._?@][\w.$#@~?]*|<<|>>|\/\/|%%|%[A-Za-z]\w*|.)/.exec(line.slice(i))!;
    i += m[0].length;
    if (/^\$?\d/.test(m[0])) {
      const v = m[0][0] === '$' ? parseInt(m[0].slice(1), 16) : number(m[0]);
      out.push(v === null || Number.isNaN(v) ? { t: 'num', text: m[0], v: NaN } : { t: 'num', text: m[0], v });
    } else if (/^\$?[A-Za-z._?@]/.test(m[0])) out.push({ t: 'id', text: m[0].replace(/^\$/, ''), v: m[0][0] === '$' ? 1 : 0 });
    else out.push(op(m[0]));
  }
  return out;
}

// ---- expressions -------------------------------------------------------------------------------------

type Tree = { o: 'num'; v: number } | { o: 'name'; name: string } | { o: 'here' } | { o: 'begin' } | { o: 'reg'; n: number } | { o: 'one'; sign: string; a: Tree } | { o: 'two'; sign: string; a: Tree; b: Tree };
interface Value {
  v: number;
  /** 1 when it is a place in the program, 0 when it is a plain number. */
  rel: number;
  /** How often each register is in it, by its number in R16. */
  regs: number[] | null;
  /** It rests on a label that is not known yet. */
  open: boolean;
}

const RANK: Record<string, number> = { '|': 1, '^': 2, '&': 3, '<<': 4, '>>': 4, '+': 5, '-': 5, '*': 6, '/': 6, '//': 6, '%': 6, '%%': 6 };

class Words {
  i = 0;
  constructor(readonly all: Token[]) {}
  get now(): Token | undefined {
    return this.all[this.i];
  }
  is(text: string): boolean {
    const n = this.now;
    return n?.t === 'op' && n.text === text;
  }
  /** The next word if it is one of these names. */
  name(names: readonly string[]): string | null {
    const n = this.now;
    if (n?.t !== 'id' || n.v || !names.includes(n.text.toLowerCase())) return null;
    this.i++;
    return n.text.toLowerCase();
  }
  tree(rank = 1): Tree {
    let a = this.leaf();
    for (;;) {
      const n = this.now;
      const r = n?.t === 'op' ? RANK[n.text] : undefined;
      if (!r || r < rank) return a;
      this.i++;
      a = { o: 'two', sign: n!.text, a, b: this.tree(r + 1) };
    }
  }
  private leaf(): Tree {
    const n = this.now;
    if (!n) throw new Fault(SYNTAX);
    this.i++;
    if (n.t === 'num') {
      if (Number.isNaN(n.v)) throw new Fault(SYNTAX);
      return { o: 'num', v: n.v };
    }
    if (n.t === 'str') return { o: 'num', v: n.v };
    if (n.t === 'id') {
      const r = n.v ? -1 : R16.indexOf(n.text.toLowerCase() as (typeof R16)[number]);
      if (!n.v && LATER.test(n.text)) throw new Fault('no instruction for this cpu level');
      return r >= 0 ? { o: 'reg', n: r } : { o: 'name', name: n.text };
    }
    if (n.text === '$') return { o: 'here' };
    if (n.text === '$$') return { o: 'begin' };
    if ('+-~!'.includes(n.text)) return { o: 'one', sign: n.text, a: this.tree(7) };
    if (n.text === '(') {
      const a = this.tree();
      if (!this.is(')')) throw new Fault("expecting `)'");
      this.i++;
      return a;
    }
    throw new Fault(SYNTAX);
  }
}

// ---- operands ----------------------------------------------------------------------------------------

interface Operand {
  t: 'r8' | 'r16' | 'seg' | 'mem' | 'num' | 'far';
  n: number;
  /** What was said of its size: 8, 16, or 0 for nothing. */
  size: number;
  how: '' | 'short' | 'near' | 'far';
  seg: number;
  tree?: Tree;
  other?: Tree;
}
/** Registers and instructions of later processors, which this machine does not have. */
const LATER = /^(e(ax|bx|cx|dx|si|di|sp|bp|ip)|r(ax|bx|cx|dx|si|di|sp|bp)|r\d+[bwd]?|fs|gs|[cd]r\d|st\d?|[xyz]?mm\d+)$/i;
const NEWER = /^(movzx|movsx|bt|bts|btr|btc|bsf|bsr|shld|shrd|set[a-z]+|cmov[a-z]+|cpuid|rdtsc|rdmsr|wrmsr|[ls]gdt|[ls]idt|lldt|ltr|[ls]msw|clts|invd|wbinvd|invlpg|syscall|sysenter|sysexit|(lods|stos|movs|cmps|scas|ins|outs)[dq]|pushad|popad|pushfd|popfd|iretd|cdq|cwde|jecxz|bswap|xadd|cmpxchg|rsm|ud2|pause|rdrand|f(ld|st|add|sub|mul|div|nop|init|com|ild|ist|x)[a-z0-9]*|p[a-z]{2,}(b|w|d|q|dq)|mov[aud](ps|pd|qa|qu|q)?)$/i;
const MISSING = /^(aaa|aas|daa|das|xlat|into|enter|leave|bound|ins[bw]|outs[bw]|wait|esc|salc|in|out)$/i;
const DATA: Record<string, number> = { db: 1, dw: 2, dd: 4 };
const SPACE: Record<string, number> = { resb: 1, resw: 2, resd: 4 };
const PREFIX: Record<string, number> = { rep: 0xf3, repe: 0xf3, repz: 0xf3, repne: 0xf2, repnz: 0xf2, es: 0x26, cs: 0x2e, ss: 0x36, ds: 0x3e };
const SIZES = ['byte', 'word', 'short', 'near', 'far', 'dword', 'qword', 'strict'] as const;

function operand(w: Words): Operand {
  const out: Operand = { t: 'num', n: 0, size: 0, how: '', seg: -1 };
  for (let s; (s = w.name(SIZES)); ) {
    if (s === 'byte') out.size = 8;
    else if (s === 'word') out.size = 16;
    else if (s === 'short' || s === 'near' || s === 'far') out.how = s;
    else if (s !== 'strict') throw new Fault('no instruction for this cpu level');
  }
  const n = w.now;
  const name = n?.t === 'id' && !n.v ? n.text.toLowerCase() : '';
  const after = w.all[w.i + 1];
  const alone = !after || (after.t === 'op' && (after.text === ',' || after.text === ':')) || after.t !== 'op';
  if (name && alone) {
    const [a, b, c] = [R8.indexOf(name as (typeof R8)[number]), R16.indexOf(name as (typeof R16)[number]), SEG.indexOf(name as (typeof SEG)[number])];
    if (LATER.test(name)) throw new Fault('no instruction for this cpu level');
    if (a >= 0 || b >= 0 || c >= 0) {
      w.i++;
      return { ...out, t: a >= 0 ? 'r8' : b >= 0 ? 'r16' : 'seg', n: Math.max(a, b, c) };
    }
  }
  if (w.is('[')) {
    w.i++;
    w.name(['word', 'near', 'rel', 'abs']);
    const s = w.now;
    const next = w.all[w.i + 1];
    if (s?.t === 'id' && next?.t === 'op' && next.text === ':') {
      out.seg = SEG.indexOf(s.text.toLowerCase() as (typeof SEG)[number]);
      if (out.seg < 0) throw new Fault(LATER.test(s.text) ? 'no instruction for this cpu level' : 'invalid segment override');
      w.i += 2;
    }
    out.tree = w.tree();
    if (!w.is(']')) throw new Fault('expecting ] at end of memory operand');
    w.i++;
    return { ...out, t: 'mem' };
  }
  out.tree = w.tree();
  if (w.is(':')) {
    w.i++;
    return { ...out, t: 'far', other: out.tree, tree: w.tree() };
  }
  return out;
}

// ---- lines -------------------------------------------------------------------------------------------

interface Item {
  file: string;
  line: number;
  label: string;
  /** The label that names beginning with a dot belong to here. */
  scope: string;
  times: Tree[];
  prefix: number[];
  kind: 'none' | 'code' | 'data' | 'equ' | 'space' | 'align';
  name: string;
  ops: Operand[];
  /** Data: numbers, or the bytes of a text. */
  data: (Tree | number[])[];
  tree?: Tree;
  /** For each time it is written: the shortest form it may still have. */
  least: Map<number, number>;
}
interface Source {
  file: string;
  line: number;
  text: string;
  item: Item | null;
}

const known = (name: string) => BY_NAME.has(name) || name in DATA || name in SPACE || name in PREFIX || name === 'times' || name === 'equ' || name === 'align' || name === 'lock' || NEWER.test(name) || MISSING.test(name);

export function assemble(text: string, file = 'boot.asm', find: (name: string) => string | null = () => null): Built {
  const notes: Note[] = [];
  const sources: Source[] = [];
  const names = new Map<string, Token[]>();
  let org: number | null = null;
  let scope = '';
  let failed = false;
  /** Where each was noticed: an "originally defined here" follows its error. */
  const noticed = new Map<Note, number>();
  const note = (kind: Note['kind'], at: { file: string; line: number }, what: string, by = at) => {
    if (kind === 'error') failed = true;
    if (notes.some((n) => n.line === at.line && n.file === at.file && n.text === what)) return;
    const n: Note = { file: at.file, line: at.line, kind, text: what };
    notes.push(n);
    noticed.set(n, sources.findIndex((s) => s.file === by.file && s.line === by.line));
  };

  /** Puts what was defined in the place of its name. */
  const expand = (all: Token[], depth = 0): Token[] => (depth > 16 ? all : all.flatMap((t) => (t.t === 'id' && !t.v && names.has(t.text) ? expand(names.get(t.text)!, depth + 1) : [t])));

  function parse(all: Token[], at: Source): Item | null {
    const w = new Words(all);
    const item: Item = { file: at.file, line: at.line, label: '', scope, times: [], prefix: [], kind: 'none', name: '', ops: [], data: [], least: new Map() };
    const first = w.now!;
    if (first.t !== 'id' || (!first.v && ([...R8, ...R16] as string[]).includes(first.text.toLowerCase()))) throw new Fault(`label, instruction or prefix expected at start of line, found \`${first.text}'`);
    const next = all[1];
    const colon = next?.t === 'op' && next.text === ':';
    let label = '';
    if (colon || first.v || !known(first.text.toLowerCase())) {
      w.i++;
      if (colon) w.i++;
      label = first.text;
      item.label = label[0] === '.' ? scope + label : label;
      if (label[0] !== '.' && w.now?.text.toLowerCase() !== 'equ') scope = label;
      item.scope = scope;
      if (!w.now) {
        if (!colon) note('warning', at, `label \`${label}' alone on a line without a colon might be in error [-w+label-orphan]`);
        return item;
      }
    }
    for (;;) {
      const n = w.now;
      const name = n?.t === 'id' ? n.text.toLowerCase() : '';
      if (!n) {
        if (!item.prefix.length && !item.times.length) throw new Fault(SYNTAX);
        return item.prefix.length ? { ...item, kind: 'code', name: '' } : item;
      }
      if (!name || !known(name)) throw new Fault(`instruction expected, found \`${label && !colon ? `${label} ` : ''}${n.text}'`);
      w.i++;
      if (name === 'times') {
        const from = w.i;
        if (w.now?.t === 'id' && known(w.now.text.toLowerCase())) throw new Fault('non-constant argument supplied to TIMES');
        item.times.push(w.tree());
        if (w.i === from) throw new Fault(SYNTAX);
        continue;
      }
      if (name in PREFIX && !(name === 'es' && w.is(':'))) {
        item.prefix.push(PREFIX[name]);
        continue;
      }
      if (name === 'lock') {
        note('warning', at, 'instruction is not lockable [-w+prefix-lock-error]');
        continue;
      }
      item.name = name;
      break;
    }
    const { name } = item;
    if (name === 'equ') {
      if (!label || !w.now) throw new Fault('bad syntax for EQU');
      item.kind = 'equ';
      item.tree = w.tree();
    } else if (name in DATA) {
      item.kind = 'data';
      if (!w.now) note('warning', at, 'no operand for data declaration [-w+db-empty]');
      while (w.now) {
        const n = w.now;
        const after = all[w.i + 1];
        if (n.t === 'str' && (!after || after.text === ',' || after.t !== 'op')) (w.i++, item.data.push(n.bytes!));
        else item.data.push(w.tree());
        if (w.now && !w.is(',')) throw new Fault(`comma expected after operand, got \`${w.now.text}'`);
        w.i++;
      }
    } else if (name in SPACE) {
      item.kind = 'space';
      item.tree = w.tree();
      note('warning', at, 'uninitialized space declared in .text section: zeroing [-w+zeroing]');
    } else if (name === 'align') {
      item.kind = 'align';
      item.tree = w.tree();
      if (w.is(',')) w.i = all.length;
    } else if (!BY_NAME.has(name)) throw new Fault(NEWER.test(name) ? 'no instruction for this cpu level' : `the small machine of this page has no \`${name}'`);
    else {
      item.kind = 'code';
      while (w.now) {
        item.ops.push(operand(w));
        if (w.now && !w.is(',')) throw new Fault('comma, colon, decorator or end of line expected after operand');
        w.i++;
      }
      // What may be left out.
      if ((name === 'aam' || name === 'aad') && !item.ops.length) item.ops.push({ t: 'num', n: 0, size: 0, how: '', seg: -1, tree: { o: 'num', v: 10 } });
      if (name === 'imul' && item.ops.length === 2 && item.ops[1].t === 'num') item.ops.unshift(item.ops[0]);
    }
    if (w.now) throw new Fault(SYNTAX);
    return item;
  }

  /** Orders to the assembler itself. True when the line was one. */
  function order(all: Token[], at: Source, depth: number): boolean {
    let words_ = all;
    if (all[0].text === '[' && all[all.length - 1].text === ']') words_ = all.slice(1, -1);
    const name = words_[0]?.t === 'id' ? words_[0].text.toLowerCase() : '';
    const rest = words_.slice(1);
    if (words_[0]?.t === 'op' && /^%[a-z]/i.test(words_[0].text)) {
      const what = words_[0].text.toLowerCase();
      if (what === '%define' || what === '%idefine' || what === '%assign') {
        if (rest[0]?.t !== 'id') throw new Fault(`\`${what}' expects a macro identifier`);
        if (rest[1]?.text === '(' && at.text.includes(`${rest[0].text}(`)) throw new Fault(`the small assembler of this page has no macros with parameters`);
        names.set(rest[0].text, rest.slice(1));
      } else if (what === '%include') {
        const other = rest[0]?.t === 'str' ? find(rest[0].text) : null;
        if (other === null || depth > 8) throw new Fault(`unable to open include file \`${rest[0]?.text ?? ''}': No such file or directory`);
        load(other, rest[0].text, depth + 1);
      } else throw new Fault(`the small assembler of this page has no \`${what}'`);
      return true;
    }
    if (words_ === all && all[1]?.text === ':') return false;
    if (name === 'bits' && rest.length) {
      if (rest[0].v !== 16) throw new Fault([32, 64].includes(rest[0].v) ? 'no instruction for this cpu level' : `\`${rest[0].text}' is not a valid segment size; must be 16, 32 or 64`);
    } else if (name === 'org' && rest.length) {
      const v = value(new Words(rest).tree(), 0, '');
      if (v.open) throw new Fault('No or invalid offset specified in ORG directive.');
      if (org !== null && org !== v.v) throw new Fault('program origin redefined');
      org = v.v;
    } else if (name === 'section' || name === 'segment') {
      if (rest[0] && !/^\.?text$/i.test(rest[0].text)) throw new Fault('the small assembler of this page has only the section .text');
    } else if (!['use16', 'cpu', 'global', 'extern', 'default'].includes(name)) return false;
    return true;
  }

  function load(source: string, name: string, depth: number): void {
    source.replace(/\r/g, '').split('\n').forEach((line, i, all) => {
      if (i === all.length - 1 && !line) return;
      const at: Source = { file: name, line: i + 1, text: line, item: null };
      sources.push(at);
      let said = false;
      const cut = words(line, (t) => ((said = true), note('warning', at, t)));
      try {
        if (!cut.length) return;
        const defines = cut[0].t === 'op' && cut[0].text[0] === '%';
        const full = defines ? cut : expand(cut);
        if (said) throw new Fault(SYNTAX);
        if (!full.length || order(full, at, depth)) return;
        at.item = parse(full, at);
      } catch (e) {
        if (!(e instanceof Fault)) throw e;
        note('error', at, e.message);
      }
    });
  }

  // ---- values ----------------------------------------------------------------------------------------

  const symbols = new Map<string, { v: number; rel: number; at: Source | Item }>();
  let missing: string[] = [];
  function value(t: Tree, here: number, where: string): Value {
    const plain = (v: number): Value => ({ v, rel: 0, regs: null, open: false });
    switch (t.o) {
      case 'num': return plain(t.v);
      case 'here': return { v: here, rel: 1, regs: null, open: false };
      case 'begin': return { v: org ?? 0, rel: 1, regs: null, open: false };
      case 'reg': return { v: 0, rel: 0, regs: R16.map((_, i) => (i === t.n ? 1 : 0)), open: false };
      case 'name': {
        const s = symbols.get(t.name[0] === '.' ? where + t.name : t.name);
        if (!s) missing.push(t.name);
        return s ? { v: s.v, rel: s.rel, regs: null, open: false } : { v: 0, rel: 1, regs: null, open: true };
      }
      case 'one': {
        const a = value(t.a, here, where);
        if (t.sign === '+') return a;
        if (a.open) return a;
        if (a.rel || a.regs) throw new Fault('invalid operand type');
        return plain(t.sign === '-' ? -a.v : t.sign === '~' ? ~a.v : a.v ? 0 : 1);
      }
      case 'two': {
        const [a, b] = [value(t.a, here, where), value(t.b, here, where)];
        const open = a.open || b.open;
        if (t.sign === '+' || t.sign === '-') {
          const s = t.sign === '+' ? 1 : -1;
          const regs = a.regs || b.regs ? R16.map((_, i) => (a.regs?.[i] ?? 0) + s * (b.regs?.[i] ?? 0)) : null;
          return { v: a.v + s * b.v, rel: open ? 0 : a.rel + s * b.rel, regs, open };
        }
        if (open) return { v: 0, rel: 0, regs: null, open };
        const [x, y] = [a.v, b.v];
        if (t.sign === '*' && (a.regs || b.regs) && !a.rel && !b.rel && !(a.regs && b.regs)) return { v: x * y, rel: 0, regs: (a.regs ?? b.regs)!.map((n) => n * (a.regs ? y : x)), open };
        if (a.rel || b.rel || a.regs || b.regs) throw new Fault(t.sign.startsWith('/') ? 'division operator may only be applied to scalar values' : 'invalid operand type');
        if ('/%'.includes(t.sign[0]) && !y) throw new Fault('division by zero');
        return plain(({ '*': x * y, '/': Math.trunc(x / y), '//': Math.trunc(x / y), '%': x % y, '%%': x % y, '<<': x * 2 ** (y & 63), '>>': Math.floor(x / 2 ** (y & 63)), '&': Number(BigInt.asIntN(64, BigInt(x) & BigInt(y))), '|': Number(BigInt(x) | BigInt(y)), '^': Number(BigInt(x) ^ BigInt(y)) } as Record<string, number>)[t.sign]);
      }
    }
  }

  // ---- encoding --------------------------------------------------------------------------------------

  /** A piece of the output: bytes, and whether they are an address, which a listing shows in brackets. */
  interface Piece {
    bytes: number[];
    address?: number;
  }
  interface Worked extends Operand {
    val: Value;
    far?: Value;
    base: number;
  }
  const byte = (v: number) => ((v % 256) + 256) % 256;
  const two = (v: number) => [byte(v), byte(Math.floor(v / 256))];
  const small = (v: number) => (v >= -128 && v < 128) || (v >= 0xff80 && v < 0x10000);

  function work(o: Operand, here: number, item: Item): Worked {
    const val = o.tree ? value(o.tree, here, item.scope) : { v: 0, rel: 0, regs: null, open: false };
    const out: Worked = { ...o, val, base: -1 };
    if (o.other) out.far = value(o.other, here, item.scope);
    if (o.t === 'mem' && val.regs) {
      const used = val.regs.flatMap((n, i) => (n ? [[R16[i], n] as const] : []));
      const base = BASES.findIndex((b) => b.split('+').length === used.length && b.split('+').every((r) => used.some(([u, n]) => u === r && n === 1)));
      if (used.length > 2) throw new Fault('invalid effective address: too many registers');
      if (used.length && base < 0) throw new Fault('invalid 16-bit effective address');
      out.base = base;
    } else if (o.t !== 'mem' && val.regs) throw new Fault('invalid operand type');
    if (val.rel !== 0 && val.rel !== 1) throw new Fault('invalid operand type');
    return out;
  }

  /** @param only there is no longer form */
  function fits(k: Kind, o: Worked, from: number, size: number, only: boolean): boolean {
    const num = o.t === 'num' && !o.how;
    switch (k) {
      case 'al': return o.t === 'r8' && o.n === 0;
      case 'cl': return o.t === 'r8' && o.n === 1;
      case 'ax': return o.t === 'r16' && o.n === 0;
      case 'dx': return o.t === 'r16' && o.n === 2;
      case 'r8': return o.t === 'r8';
      case 'r16': return o.t === 'r16';
      case 'es': case 'cs': case 'ss': case 'ds': return o.t === 'seg' && SEG[o.n] === k;
      case 'sreg': return o.t === 'seg' && o.n !== 1;
      case 'rm8': return o.t === 'r8' || (o.t === 'mem' && o.size !== 16 && !o.how);
      case 'rm16': return o.t === 'r16' || (o.t === 'mem' && o.size !== 8 && o.how !== 'far' && o.how !== 'short');
      case 'm': return o.t === 'mem' || num;
      case 'o8': return o.t === 'mem' && o.base < 0 && o.size !== 16;
      case 'o16': return o.t === 'mem' && o.base < 0 && o.size !== 8;
      case 'i8': case 'u8': return num && o.size !== 16;
      case 'i16': return num && o.size !== 8;
      case 's8': return num && (o.size === 8 || (!o.val.rel && (o.val.open || small(o.val.v))));
      case '1': return num && !o.val.rel && !o.val.open && o.val.v === 1;
      // A jump to a place in the program is short if it can be; to a plain address it is not.
      case 'rel8': {
        if (o.t !== 'num' || o.how === 'far') return false;
        const far = o.val.v - (from + size);
        return o.how === 'short' || only || o.val.open || (o.val.rel === 1 && far >= -128 && far < 128);
      }
      case 'rel16': return o.t === 'num' && (o.how === '' || o.how === 'near');
      case 'far': return o.t === 'far';
    }
  }

  function encode(item: Item, from: number, here: number, turn: number, final: boolean): Piece[] {
    const out: Piece[] = [{ bytes: [...item.prefix] }];
    if (!item.name) return out;
    const ops = item.ops.map((o) => work(o, here, item));
    const forms = BY_NAME.get(item.name)!;
    const length = (f: Form) => item.prefix.length + f.code.length + 1;
    const only = !forms.some((f) => f.kinds[0] === 'rel16');
    const match = (f: Form, all = ops) => f.kinds.length === all.length && f.kinds.every((k, i) => fits(k, all[i], from, length(f), only));
    const first = item.least.get(turn) ?? 0;
    let at = forms.findIndex((f, i) => i >= first && match(f));
    if (at < 0) {
      const loose = ops.map((o) => (o.t === 'mem' ? { ...o, size: 0 } : o));
      throw new Fault(ops.some((o) => o.t === 'mem' && o.size) && forms.some((f) => match(f, loose)) ? 'mismatch in operand sizes' : COMBINATION);
    }
    item.least.set(turn, at);
    const f = forms[at];
    // Memory of no said size, and no register that says it: NASM's older versions ask, and so does this.
    const both = f.kinds.some((k) => k === 'rm8') && forms.some((g) => g.kinds.includes('rm16') && g.kinds.length === f.kinds.length);
    if (both && ops.some((o) => o.t === 'mem' && !o.size) && !ops.some((o, i) => o.t !== 'mem' && o.t !== 'num' && f.kinds[i] !== 'cl') && !ops.some((o) => o.t === 'num' && o.size)) throw new Fault('operation size not specified');
    const memory = ops.find((o) => o.t === 'mem');
    if (memory && memory.seg >= 0) out[0].bytes.push(0x26 + memory.seg * 8);
    const code = [...f.code];
    const slot = f.kinds.findIndex((k) => k === 'rm8' || k === 'rm16' || k === 'm');
    const other = f.kinds.findIndex((k, i) => i !== slot && (k === 'r8' || k === 'r16' || k === 'sreg'));
    if (f.plus) code[code.length - 1] += ops[f.kinds.findIndex((k) => k === 'r8' || k === 'r16')].n;
    out[0].bytes.push(...code);
    const warn = (what: string) => final && note('warning', item, `${what} exceeds bounds [-w+number-overflow]`);
    const address = (v: Value) => {
      if (v.v < -0xffff || v.v > 0xffff) warn('word');
      out.push(v.rel === 1 ? { bytes: two(v.v), address: v.v - (org ?? 0) } : { bytes: two(v.v) });
    };
    if (f.reg || f.digit >= 0) {
      const o = ops[slot];
      const r = (f.reg ? ops[other].n : f.digit) << 3;
      if (o.t === 'r8' || o.t === 'r16') out[0].bytes.push(0xc0 | r | o.n);
      else if (o.base < 0) {
        out[0].bytes.push(6 | r);
        if (o.val.v > 0xffff && !o.val.rel) warn('word displacement');
        address(o.val.v > 0xffff ? { ...o.val, v: o.val.v % 0x10000 } : o.val);
      } else {
        const { v, rel, open } = o.val;
        const mod = rel || open ? 2 : v === 0 && o.base !== 6 ? 0 : small(v) ? 1 : 2;
        out[0].bytes.push((mod << 6) | r | o.base);
        if (mod === 1) out[0].bytes.push(byte(v));
        else if (mod === 2) address(o.val);
      }
    }
    f.kinds.forEach((k, i) => {
      const { val, far } = ops[i];
      const { v } = val;
      const last = out[out.length - 1];
      const add = (...b: number[]) => (last.address === undefined ? last.bytes.push(...b) : out.push({ bytes: b }));
      if (k === 'i8' || k === 's8') {
        if (v < -255 || (v > 255 && k === 'i8')) warn('byte');
        add(byte(v));
      } else if (k === 'u8') {
        if (v < 0 || v > 255) warn('unsigned byte');
        add(byte(v));
      } else if (k === 'i16' || k === 'o8' || k === 'o16') address(val);
      else if (k === 'rel8') {
        const d = v - (from + length(f));
        if (final && !val.open && (d < -128 || d > 127)) {
          note('error', item, 'short jump is out of range');
          warn('signed byte');
        }
        add(byte(d));
      } else if (k === 'rel16') add(...two(v - (from + length(f) + 1)));
      else if (k === 'far') {
        address(val);
        address(far!);
      }
    });
    return out;
  }

  function data(item: Item, here: number, final: boolean): Piece[] {
    const size = DATA[item.name];
    return item.data.map((d) => {
      if (Array.isArray(d)) return { bytes: [...d, ...new Array<number>((size - (d.length % size)) % size).fill(0)] };
      const v = value(d, here, item.scope);
      if (v.regs || (v.rel !== 0 && v.rel !== 1)) throw new Fault('invalid operand type');
      const most = 2 ** (size * 8);
      if (final && !v.rel && (v.v <= -most || v.v >= most)) note('warning', item, `${['', 'byte', 'word', '', 'dword'][size]} exceeds bounds [-w+number-overflow]`);
      const bytes = Array.from({ length: size }, (_, i) => byte(Math.floor(v.v / 256 ** i)));
      return v.rel && size > 1 ? { bytes, address: v.v - (org ?? 0) } : { bytes };
    });
  }

  // ---- over and over ---------------------------------------------------------------------------------

  const written = new Map<Item, { at: number; pieces: Piece[]; times: number; len: number }>();
  let bytes: number[] = [];
  /** Goes over the program once. Returns whether anything changed its place. */
  function pass(items: Item[], final: boolean): boolean {
    let moved = false;
    let at = org ?? 0;
    if (final) bytes = [];
    const define = (item: Item, v: number, rel: number) => {
      const old = symbols.get(item.label);
      if (old && old.at !== item) {
        if (final) note('error', item, `label \`${item.label}' inconsistently redefined`), note('info', old.at, `label \`${item.label}' originally defined here`, item);
        return;
      }
      if (!old || old.v !== v || old.rel !== rel) moved = true;
      symbols.set(item.label, { v, rel, at: item });
    };
    for (const item of items) {
      const from = at;
      missing = [];
      try {
        if (item.label && item.kind !== 'equ') define(item, from, 1);
        let n = 1;
        for (const t of item.times) {
          const v = value(t, from, item.scope);
          if (v.rel || v.regs) if (!v.open) throw new Fault('non-constant argument supplied to TIMES');
          if (final && v.v < 0 && !v.open) throw new Fault(`TIMES value ${v.v} is negative`);
          n = Math.max(0, v.v);
        }
        if (item.kind === 'equ') {
          const v = value(item.tree!, from, item.scope);
          if (!v.open) define(item, v.v, v.rel);
        } else if (item.kind !== 'none' || item.times.length) {
          const pieces: Piece[] = [];
          let len = 0;
          if (item.kind === 'space' || item.kind === 'align') {
            const v = value(item.tree!, from, item.scope);
            if (v.rel && !v.open) throw new Fault('non-constant argument supplied to TIMES');
            const count = item.kind === 'space' ? Math.max(0, v.v) * SPACE[item.name] : v.v > 0 ? (v.v - ((from - (org ?? 0)) % v.v)) % v.v : 0;
            if (count > MOST) throw new Fault('the small assembler of this page writes no more than 1 MiB');
            len = count;
            pieces.push({ bytes: new Array<number>(count).fill(item.kind === 'space' ? 0 : 0x90) });
          }
          for (let k = 0; k < n; k++) {
            const p = item.kind === 'code' ? encode(item, at, from, k, final) : item.kind === 'data' ? data(item, from, final) : pieces;
            const size = p.reduce((s, x) => s + x.bytes.length, 0);
            if (final) for (const x of p) for (const b of x.bytes) bytes.push(b);
            if (k === 0) len = size;
            at += size;
            if (at - (org ?? 0) > MOST) throw new Fault('the small assembler of this page writes no more than 1 MiB');
            if (!size) break;
            if (final && k === 0) written.set(item, { at: from, pieces: p, times: n, len });
          }
          if (final && written.has(item)) written.get(item)!.len = at - from;
        }
      } catch (e) {
        if (!(e instanceof Fault)) throw e;
        note('error', item, e.message);
      }
      if (final) for (const m of missing) note('error', item, `symbol \`${m[0] === '.' ? m : m}' not defined`);
    }
    return moved;
  }

  load(text, file, 0);
  const items = sources.flatMap((s) => (s.item ? [s.item] : []));
  // What is wrong with the words themselves is told first, and nothing else.
  pass(items, false);
  if (!failed) {
    for (let k = 0; k < 60 && pass(items, false) && !failed; k++);
    if (!failed) pass(items, true);
  }
  notes.sort((a, b) => noticed.get(a)! - noticed.get(b)!);
  return {
    bytes: failed ? null : Uint8Array.from(bytes),
    notes,
    org: org ?? 0,
    lines: [...written].map(([i, w]) => ({ file: i.file, line: i.line, at: w.at, len: w.len })),
    symbols: new Map([...symbols].map(([k, s]) => [k, s.v])),
    listing: failed ? '' : list(),
  };

  /** The listing: each line's number, place and bytes, eighteen digits in a row. */
  function list(): string {
    const hex = (b: number) => b.toString(16).padStart(2, '0').toUpperCase();
    const out: string[] = [];
    for (const s of sources) {
      const w = s.item && written.get(s.item);
      const rows: [number, string][] = [];
      const put = (at: number, t: string) => {
        const last = rows[rows.length - 1];
        if (last && last[1].length + t.length <= 18) last[1] += t;
        else {
          if (last) last[1] += '-';
          rows.push([at, t]);
        }
      };
      if (w) {
        let at = w.at - (org ?? 0);
        const begin = at;
        for (const p of w.pieces) {
          if (p.address !== undefined) put(at, `[${two(p.address).map(hex).join('')}${p.bytes.length > 2 ? '0000' : ''}]`);
          else p.bytes.forEach((b, i) => put(at + i, hex(b)));
          at += p.bytes.length;
        }
        if (s.item!.times.length) put(begin, `<rep ${w.times.toString(16).toUpperCase()}h>`);
      }
      const no = String(s.line).padStart(6);
      rows.forEach(([at, t], i) => {
        const row = `${no} ${at.toString(16).padStart(8, '0').toUpperCase()} ${t.padEnd(19)}`;
        out.push(i ? row : `${row}     ${s.text}`);
      });
      if (!rows.length) out.push(`${no} ${' '.repeat(28)}     ${s.text}`);
    }
    return `${out.join('\n')}\n`;
  }
}
