// The instructions of the small machine on the home page, in one table. The assembler (asm86.ts), the
// disassembler and the processor (emu86.ts) all read it, so none of them knows an instruction that the
// others do not. They are those of an 80186 that somebody needs in a boot sector, and the conditional jumps
// of a 386 that reach further. Of several forms that fit, NASM takes the one that stands first here.

export const R16 = ['ax', 'cx', 'dx', 'bx', 'sp', 'bp', 'si', 'di'] as const;
export const R8 = ['al', 'cl', 'dl', 'bl', 'ah', 'ch', 'dh', 'bh'] as const;
export const SEG = ['es', 'cs', 'ss', 'ds'] as const;
export type Reg16 = (typeof R16)[number];
export type Seg = (typeof SEG)[number];

/**
 * What can stand in the place of an operand: certain registers; any register, with or without memory (rm);
 * memory (m), or an address alone (o); a number of a byte or a word (i), one that fits a signed byte (s8), a
 * one; the distance of a jump; and another segment with a place in it.
 */
export type Kind = 'al' | 'ax' | 'cl' | 'dx' | 'es' | 'cs' | 'ss' | 'ds' | 'r8' | 'r16' | 'rm8' | 'rm16' | 'm' | 'sreg' | 'o8' | 'o16' | 'i8' | 'u8' | 'i16' | 's8' | '1' | 'rel8' | 'rel16' | 'far';
export interface Form {
  name: string;
  kinds: Kind[];
  /** The opcode; whether a register is part of it (+r); and the second byte: a register (/r) or a digit (/0 to /7). */
  code: number[];
  plus: boolean;
  reg: boolean;
  digit: number;
  /** What follows: bytes and words. */
  tail: string;
}

const rows: string[] = [];
['add', 'or', 'adc', 'sbb', 'and', 'sub', 'xor', 'cmp'].forEach((n, i) => {
  const at = (k: number) => (i * 8 + k).toString(16).padStart(2, '0');
  rows.push(`${n} rm8,r8 ${at(0)} /r`, `${n} rm16,r16 ${at(1)} /r`, `${n} r8,rm8 ${at(2)} /r`, `${n} r16,rm16 ${at(3)} /r`, `${n} al,i8 ${at(4)} b`, `${n} rm16,s8 83 /${i} b`, `${n} ax,i16 ${at(5)} w`, `${n} rm8,i8 80 /${i} b`, `${n} rm16,i16 81 /${i} w`);
});
rows.push(
  ...`mov rm16,sreg 8c /r|mov sreg,rm16 8e /r|mov al,o8 a0 w|mov ax,o16 a1 w|mov o8,al a2 w|mov o16,ax a3 w
mov rm8,r8 88 /r|mov rm16,r16 89 /r|mov r8,rm8 8a /r|mov r16,rm16 8b /r|mov r8,i8 b0 +r b|mov r16,i16 b8 +r w|mov rm8,i8 c6 /0 b|mov rm16,i16 c7 /0 w
test rm8,r8 84 /r|test rm16,r16 85 /r|test r8,rm8 84 /r|test r16,rm16 85 /r|test al,i8 a8 b|test ax,i16 a9 w|test rm8,i8 f6 /0 b|test rm16,i16 f7 /0 w
nop - 90|xchg ax,r16 90 +r|xchg r16,ax 90 +r|xchg r8,rm8 86 /r|xchg r16,rm16 87 /r|xchg rm8,r8 86 /r|xchg rm16,r16 87 /r
inc r16 40 +r|dec r16 48 +r|inc rm8 fe /0|dec rm8 fe /1|inc rm16 ff /0|dec rm16 ff /1
push r16 50 +r|pop r16 58 +r|push es 06|push cs 0e|push ss 16|push ds 1e|pop es 07|pop ss 17|pop ds 1f|push s8 6a b|push i16 68 w|push rm16 ff /6|pop rm16 8f /0
pusha - 60|popa - 61|pushf - 9c|popf - 9d|sahf - 9e|lahf - 9f|lea r16,m 8d /r|les r16,m c4 /r|lds r16,m c5 /r|cbw - 98|cwd - 99|xlatb - d7|aam u8 d4 b|aad u8 d5 b
imul r16,rm16,s8 6b /r b|imul r16,rm16,i16 69 /r w|imul r16,rm16 0f af /r
lodsb - ac|lodsw - ad|stosb - aa|stosw - ab|movsb - a4|movsw - a5|cmpsb - a6|cmpsw - a7|scasb - ae|scasw - af
jmp rel8 eb b|jmp rel16 e9 w|jmp rm16 ff /4|jmp far ea ww|call rel16 e8 w|call rm16 ff /2|call far 9a ww|ret - c3|ret i16 c2 w|retn - c3|retn i16 c2 w|retf - cb|iret - cf
int u8 cd b|int3 - cc|loop rel8 e2 b|loope rel8 e1 b|loopz rel8 e1 b|loopne rel8 e0 b|loopnz rel8 e0 b|jcxz rel8 e3 b
in al,u8 e4 b|in ax,u8 e5 b|in al,dx ec|in ax,dx ed|out u8,al e6 b|out u8,ax e7 b|out dx,al ee|out dx,ax ef
cli - fa|sti - fb|cld - fc|std - fd|clc - f8|stc - f9|cmc - f5|hlt - f4`.split(/[|\n]/),
);
['test', '', 'not', 'neg', 'mul', 'imul', 'div', 'idiv'].forEach((n, i) => i > 1 && rows.push(`${n} rm8 f6 /${i}`, `${n} rm16 f7 /${i}`));
['rol', 'ror', 'rcl', 'rcr', 'shl', 'shr', '', 'sar', 'sal'].forEach((n, k) => {
  const i = n === 'sal' ? 4 : k;
  if (n) rows.push(`${n} rm8,1 d0 /${i}`, `${n} rm16,1 d1 /${i}`, `${n} rm8,cl d2 /${i}`, `${n} rm16,cl d3 /${i}`, `${n} rm8,u8 c0 /${i} b`, `${n} rm16,u8 c1 /${i} b`);
});
/** The sixteen conditions and their other names. */
export const CONDITIONS = ['o', 'no', 'c b nae', 'nc ae nb', 'z e', 'nz ne', 'be na', 'a nbe', 's', 'ns', 'p pe', 'np po', 'l nge', 'ge nl', 'le ng', 'g nle'];
CONDITIONS.forEach((names, i) => names.split(' ').forEach((n) => rows.push(`j${n} rel8 ${(0x70 + i).toString(16)} b`, `j${n} rel16 0f ${(0x80 + i).toString(16)} w`)));

export const FORMS: Form[] = rows.map((row) => {
  const [name, kinds, ...rest] = row.split(' ');
  const digit = rest.find((t) => /^\/\d$/.test(t));
  return {
    name,
    kinds: kinds === '-' ? [] : (kinds.split(',') as Kind[]),
    code: rest.filter((t) => /^[0-9a-f]{2}$/.test(t)).map((t) => parseInt(t, 16)),
    plus: rest.includes('+r'),
    reg: rest.includes('/r'),
    digit: digit ? Number(digit[1]) : -1,
    tail: rest.find((t) => /^[bw]+$/.test(t)) ?? '',
  };
});
/** The forms of each name, in the order in which they are tried. */
export const BY_NAME = new Map<string, Form[]>();
for (const f of FORMS) BY_NAME.set(f.name, [...(BY_NAME.get(f.name) ?? []), f]);

/** The forms of each first byte, and of each second byte after 0f. The first name of several is the one shown. */
const ONE: Form[][] = Array.from({ length: 256 }, () => []);
const TWO: Form[][] = Array.from({ length: 256 }, () => []);
for (const f of FORMS) for (let r = 0; r < (f.plus ? 8 : 1); r++) (f.code.length > 1 ? TWO[f.code[1] + r] : ONE[f.code[0] + r]).push(f);

/** Registers that can add up to an address, as the second byte of an instruction counts them. */
export const BASES = ['bx+si', 'bx+di', 'bp+si', 'bp+di', 'si', 'di', 'bp', 'bx'];

/** An operand of a decoded instruction. */
export type Place =
  | { t: 'r8' | 'r16' | 'seg'; n: number }
  | { t: 'm8' | 'm16'; base: number; disp: number; seg: number } // base: into BASES, -1 for an address alone
  | { t: 'n'; v: number; wide: boolean }
  | { t: 'to'; v: number }
  | { t: 'far'; seg: number; v: number };
export interface Decoded {
  form: Form;
  len: number;
  /** The segment it names itself, or -1; and f2 or f3 before a string instruction, or 0. */
  seg: number;
  rep: number;
  places: Place[];
}

const signed = (b: number) => (b & 0x80 ? b - 0x100 : b);

/** Reads one instruction. `at` gives the bytes from its beginning; `ip` is where it stands. Null: there is none. */
export function read(at: (i: number) => number, ip: number): Decoded | null {
  let i = 0;
  let [seg, rep] = [-1, 0];
  for (; i < 4; i++) {
    const p = at(i);
    if (p === 0x26 || p === 0x2e || p === 0x36 || p === 0x3e) seg = (p - 0x26) >> 3;
    else if (p === 0xf2 || p === 0xf3) rep = p;
    else break;
  }
  const word = (k: number) => at(k) | (at(k + 1) << 8);
  let op = at(i++);
  let all = ONE[op];
  if (op === 0x0f) all = TWO[(op = at(i++))];
  if (!all.length) return null;
  const second = at(i);
  const form = all[0].digit < 0 ? all[0] : all.find((f) => f.digit === ((second >> 3) & 7));
  if (!form || (form.kinds[0] === 'sreg' && ((second >> 3) & 7) === 1) || (form.kinds.includes('sreg') && ((second >> 3) & 7) > 3)) return null;
  let rm: Place | null = null;
  const both = (size: 8 | 16): Place => (rm!.t === 'r16' ? { t: size === 8 ? 'r8' : 'r16', n: (rm as { n: number }).n } : { ...(rm as { t: 'm16'; base: number; disp: number; seg: number }), t: size === 8 ? 'm8' : 'm16' });
  if (form.reg || form.digit >= 0) {
    i++;
    const mod = second >> 6;
    const r = second & 7;
    if (mod === 3) rm = { t: 'r16', n: r };
    else if (mod === 0 && r === 6) (rm = { t: 'm16', base: -1, disp: word(i), seg }), (i += 2);
    else {
      rm = { t: 'm16', base: r, disp: mod === 1 ? signed(at(i)) : mod === 2 ? word(i) : 0, seg };
      i += mod;
    }
    if (rm.t === 'r16' && form.kinds.includes('m')) return null;
  }
  const reg = form.plus ? op & 7 : (second >> 3) & 7;
  const places = form.kinds.map((k): Place => {
    switch (k) {
      case 'al': return { t: 'r8', n: 0 };
      case 'cl': return { t: 'r8', n: 1 };
      case 'ax': return { t: 'r16', n: 0 };
      case 'dx': return { t: 'r16', n: 2 };
      case 'es': case 'cs': case 'ss': case 'ds': return { t: 'seg', n: SEG.indexOf(k) };
      case 'sreg': return { t: 'seg', n: reg };
      case 'r8': return { t: 'r8', n: reg };
      case 'r16': return { t: 'r16', n: reg };
      case 'rm8': return both(8);
      case 'rm16': case 'm': return both(16);
      case 'o8': case 'o16': return { t: k === 'o8' ? 'm8' : 'm16', base: -1, disp: word((i += 2) - 2), seg };
      case 'i8': case 'u8': return { t: 'n', v: at(i++), wide: false };
      case 's8': return { t: 'n', v: signed(at(i++)) & 0xffff, wide: true };
      case 'i16': return { t: 'n', v: word((i += 2) - 2), wide: true };
      case '1': return { t: 'n', v: 1, wide: false };
      case 'rel8': return { t: 'to', v: signed(at(i++)) };
      case 'rel16': return { t: 'to', v: word((i += 2) - 2) };
      case 'far': return { t: 'far', v: word((i += 4) - 4), seg: word(i - 2) };
    }
  });
  for (const p of places) if (p.t === 'to') p.v = (ip + i + p.v) & 0xffff;
  return { form, len: i, seg, rep, places };
}

const h = (n: number, w: number) => '0x' + n.toString(16).padStart(w, '0');

/** An instruction as NASM's users write it. */
export function write(d: Decoded): string {
  // Memory says how large it is where no register does.
  const sized = d.form.kinds.some((k) => /^(rm|o)/.test(k)) && !d.places.some((p) => p.t === 'r8' || p.t === 'r16' || p.t === 'seg');
  const shift = d.form.kinds[1] === 'cl';
  const text = d.places.map((p) => {
    if ('n' in p) return (p.t === 'r8' ? R8 : p.t === 'r16' ? R16 : SEG)[p.n];
    if (p.t === 'n') return d.form.kinds.includes('1') ? '1' : h(p.v, p.wide ? 4 : 2);
    if (p.t === 'to') return h(p.v, 4);
    if (p.t === 'far') return `${h(p.seg, 4)}:${h(p.v, 4)}`;
    const base = p.base < 0 ? '' : BASES[p.base];
    const far = p.disp < 0 ? `-${h(-p.disp, 2)}` : p.disp || !base ? `${base && '+'}${h(p.disp, base && p.disp < 0x80 ? 2 : 4)}` : '';
    return `${sized || shift ? (p.t === 'm8' ? 'byte ' : 'word ') : ''}[${p.seg >= 0 ? `${SEG[p.seg]}:` : ''}${base}${far}]`;
  });
  const { name } = d.form;
  const rep = d.rep && /^(lods|stos|movs|cmps|scas)/.test(name) ? (d.rep === 0xf2 ? 'repne ' : /^(cmps|scas)/.test(name) ? 'repe ' : 'rep ') : '';
  return `${rep}${name}${text.length ? ` ${text.join(', ')}` : ''}`;
}
