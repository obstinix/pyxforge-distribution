// A small PC for the boot sectors on this site: the processor of an 80186 in real mode, one mebibyte of
// memory with a text screen in it, a serial port, a keyboard, a disk, and as much of a BIOS as a boot sector
// asks for. It knows the instructions of i8086.ts; anything else stops it with "unsupported". The debugger
// on the page steps through real bytes with it: disassembly, registers and flags come from executing them,
// not from a script. What it does was compared with QEMU's: see docs/DEVELOPMENT.md.
import { BOOT_BIN } from './bootbin';
import { R16, read, SEG, write, type Decoded, type Place } from './i8086';

export const ORG = 0x7c00;
/** The text screen: a character and its colours for each cell. */
export const VIDEO = 0xb8000;
export const ROWS = 25;

export interface Ins {
  at: number; // linear address
  len: number;
  bytes: number[];
  text: string; // NASM-style
}

export interface Cpu {
  ax: number;
  bx: number;
  cx: number;
  dx: number;
  si: number;
  di: number;
  sp: number;
  bp: number;
  cs: number;
  ds: number;
  es: number;
  ss: number;
  ip: number;
  cf: boolean;
  pf: boolean;
  af: boolean;
  zf: boolean;
  sf: boolean;
  df: boolean;
  of: boolean;
  intr: boolean; // IF
  /** It stands on a hlt. With interrupts on, the next tick of the clock wakes it. */
  halted: boolean;
  /** It has met an int3, on which debuggers stop. */
  trap: boolean;
  /** It waits for a key; and for how many milliseconds it waits. */
  asks: boolean;
  sleep: number;
  fault: string | null;
  /** All that was printed with the BIOS, and all that was sent to COM1. */
  screen: string;
  serial: string;
  /** Keys that were pressed and not read yet: the scan code, and the character. */
  keys: number[];
  /** Ticks of the clock since it was switched on: 18.2 a second. */
  ticks: number;
  disk: Uint8Array;
  steps: number;
}

const h = (n: number, w = 4) => '0x' + n.toString(16).padStart(w, '0');
const rd16 = (m: Uint8Array, a: number) => m[a & 0xfffff] | (m[(a + 1) & 0xfffff] << 8);

// ---- memory and power ----------------------------------------------------------------------------------

/** Memory as the BIOS leaves it: the first sector of the disk at 0x7C00, and an empty screen. */
export function makeMemory(disk: Uint8Array = BOOT_BIN, cols = 80): Uint8Array<ArrayBuffer> {
  const m = new Uint8Array(0x100000);
  m.set(disk.subarray(0, 512), ORG);
  m[0x413] = 639 & 255; // KiB of memory
  m[0x414] = 639 >> 8;
  clear(m, cols);
  return m;
}
function clear(m: Uint8Array, cols: number): void {
  m[0x449] = cols === 40 ? 1 : 3; // the video mode, the columns, and where the cursor is
  m[0x44a] = cols;
  m[0x450] = m[0x451] = 0;
  for (let a = VIDEO; a < VIDEO + 0x8000; a += 2) (m[a] = 32), (m[a + 1] = 7);
}
/** What is on the screen when the BIOS hands over, read from QEMU's memory at 0xB8000. */
export const BIOS = 'SeaBIOS (version rel-1.17.0-0-gb52ca86e094d-prebuilt.qemu.org)\n\n\niPXE (http://ipxe.org) 00:03.0 CA00 PCI2.10 PnP PMM+06FD2080+06F32080 CA00\n\n\n\nBooting from Hard Disk...\n';
/** A BIOS boots a disk only when its first sector ends in 55 AA. */
export const bootable = (m: Uint8Array): boolean => m[ORG + 510] === 0x55 && m[ORG + 511] === 0xaa;
/** What SeaBIOS, the BIOS that QEMU brings, prints otherwise: read from QEMU's screen with such a sector. */
export const REFUSED = 'Boot failed: not a bootable disk\r\n\r\nBooting from Floppy...\r\nBoot failed: could not read the boot disk\r\n\r\nBooting from DVD/CD...\r\nBoot failed: Could not read from CDROM (code 0003)\r\nNo bootable device.';

/** The processor as QEMU hands it over to a boot sector: CS:IP = 0000:7C00, DL the drive, AX the signature. */
export function reset(disk: Uint8Array = BOOT_BIN): Cpu {
  return { ax: 0xaa55, bx: 0, cx: 0, dx: 0x0080, si: 0, di: 0, sp: 0x6f0c, bp: 0, cs: 0, ds: 0, es: 0, ss: 0, ip: ORG, cf: false, pf: false, af: false, zf: false, sf: false, df: false, of: false, intr: true, halted: false, trap: false, asks: false, sleep: 0, fault: null, screen: '', serial: '', keys: [], ticks: 0, disk, steps: 0 };
}

// ---- reading instructions ------------------------------------------------------------------------------

const decoded = (m: Uint8Array, at: number, ip: number) => read((i) => m[(at + i) & 0xfffff], ip);
const unknown = (b: number) => `db ${h(b, 2)}`;

/** The instruction at a linear address. */
export function decode(m: Uint8Array, at: number, ip = at & 0xffff): Ins {
  const d = decoded(m, at, ip);
  const len = d?.len ?? 1;
  return { at, len, bytes: Array.from(m.slice(at, at + len)), text: d ? write(d) : unknown(m[at]) };
}

/** The program as a listing, from 0x7C00 up to (not including) an address. */
export function listing(m: Uint8Array, end = ORG + 0x31): Ins[] {
  const out: Ins[] = [];
  for (let a = ORG; a < end; ) {
    const i = decode(m, a);
    out.push(i);
    a += i.len;
  }
  return out;
}

// What was decoded once is kept, until somebody writes over it.
let mem: Uint8Array = new Uint8Array(0);
let kept = new Map<number, Decoded | null>();
const known = new WeakMap<Uint8Array, Map<number, Decoded | null>>();
let [low, high] = [Infinity, -1];
function next(m: Uint8Array, at: number, ip: number): Decoded | null {
  if (m !== mem) {
    mem = m;
    known.set(m, (kept = known.get(m) ?? new Map()));
    [low, high] = [Math.min(...kept.keys()), Math.max(...kept.keys())];
  }
  let d = kept.get(at);
  if (d === undefined) {
    kept.set(at, (d = decoded(m, at, ip)));
    [low, high] = [Math.min(low, at), Math.max(high, at)];
  }
  return d;
}
/** Writes a byte. */
export function poke(m: Uint8Array, at: number, v: number): void {
  at &= 0xfffff;
  m[at] = v;
  if (m === mem && at >= low && at <= high + 8) for (let a = at - 8; a <= at; a++) kept.delete(a);
}

// ---- the processor -------------------------------------------------------------------------------------

const place = (c: Cpu, p: { base: number; disp: number; seg: number }): number => {
  const { base } = p;
  const at = base < 0 ? 0 : base < 2 ? c.bx : base === 4 ? c.si : base === 5 ? c.di : base === 7 ? c.bx : c.bp;
  const more = base === 0 || base === 2 ? c.si : base === 1 || base === 3 ? c.di : 0;
  return (at + more + p.disp) & 0xffff;
};
const segment = (c: Cpu, p: { base: number; seg: number }): number => (p.seg >= 0 ? c[SEG[p.seg]] : p.base === 2 || p.base === 3 || p.base === 6 ? c.ss : c.ds);
const address = (c: Cpu, p: { base: number; disp: number; seg: number }): number => ((segment(c, p) << 4) + place(c, p)) & 0xfffff;

function get(c: Cpu, m: Uint8Array, p: Place): number {
  switch (p.t) {
    case 'r8': return p.n < 4 ? c[R16[p.n]] & 0xff : c[R16[p.n - 4]] >> 8;
    case 'r16': return c[R16[p.n]];
    case 'seg': return c[SEG[p.n]];
    case 'm8': return m[address(c, p)];
    case 'm16': return rd16(m, address(c, p));
    default: return p.v;
  }
}
function set(c: Cpu, m: Uint8Array, p: Place, v: number): void {
  switch (p.t) {
    case 'r8': {
      const r = R16[p.n & 3];
      c[r] = p.n < 4 ? (c[r] & 0xff00) | v : (c[r] & 0xff) | (v << 8);
      break;
    }
    case 'r16': c[R16[p.n]] = v; break;
    case 'seg': c[SEG[p.n]] = v; break;
    case 'm8': poke(m, address(c, p), v); break;
    case 'm16': word(m, address(c, p), v); break;
  }
}
function word(m: Uint8Array, at: number, v: number): void {
  poke(m, at, v & 0xff);
  poke(m, at + 1, v >> 8);
}
const push = (c: Cpu, m: Uint8Array, v: number) => word(m, (c.ss << 4) + (c.sp = (c.sp - 2) & 0xffff), v);
function pop(c: Cpu, m: Uint8Array): number {
  const v = rd16(m, (c.ss << 4) + c.sp);
  c.sp = (c.sp + 2) & 0xffff;
  return v;
}

/** The flags that every result sets. */
function result(c: Cpu, v: number, wide: boolean): number {
  c.zf = v === 0;
  c.sf = (v & (wide ? 0x8000 : 0x80)) !== 0;
  let b = v & 0xff;
  b ^= b >> 4;
  c.pf = ((0x6996 >> (b & 15)) & 1) === 0;
  return v;
}
function plus(c: Cpu, a: number, b: number, carry: number, wide: boolean): number {
  const r = a + b + carry;
  const v = r & (wide ? 0xffff : 0xff);
  c.cf = r !== v;
  c.of = ((a ^ v) & (b ^ v) & (wide ? 0x8000 : 0x80)) !== 0;
  c.af = ((a ^ b ^ v) & 16) !== 0;
  return result(c, v, wide);
}
function minus(c: Cpu, a: number, b: number, carry: number, wide: boolean): number {
  const r = a - b - carry;
  const v = r & (wide ? 0xffff : 0xff);
  c.cf = r < 0;
  c.of = ((a ^ b) & (a ^ v) & (wide ? 0x8000 : 0x80)) !== 0;
  c.af = ((a ^ b ^ v) & 16) !== 0;
  return result(c, v, wide);
}
function logic(c: Cpu, v: number, wide: boolean): number {
  c.cf = c.of = c.af = false;
  return result(c, v, wide);
}
function shift(c: Cpu, how: string, a: number, by: number, wide: boolean): number {
  const bits = wide ? 16 : 8;
  const top = 1 << (bits - 1);
  let v = a;
  const n = by & 31;
  for (let i = 0; i < n; i++) {
    const [was, carry] = [v, c.cf ? 1 : 0];
    if (how === 'shl' || how === 'sal' || how === 'rol' || how === 'rcl') {
      c.cf = (v & top) !== 0;
      v = ((v << 1) | (how === 'rol' ? (c.cf ? 1 : 0) : how === 'rcl' ? carry : 0)) & (top * 2 - 1);
      c.of = ((v & top) !== 0) !== c.cf;
    } else {
      c.cf = (v & 1) !== 0;
      v = (v >> 1) | (how === 'sar' ? v & top : how === 'ror' ? (c.cf ? top : 0) : how === 'rcr' ? carry * top : 0);
      c.of = how === 'sar' ? false : how === 'shr' ? (was & top) !== 0 : ((v ^ (v << 1)) & top) !== 0;
    }
  }
  if (n && how[0] === 's') result(c, v, wide);
  return v;
}
const signed = (v: number, wide: boolean) => (wide ? (v << 16) >> 16 : (v << 24) >> 24);

export const flags = (c: Cpu): number => (c.cf ? 1 : 0) | 2 | (c.pf ? 4 : 0) | (c.af ? 16 : 0) | (c.zf ? 64 : 0) | (c.sf ? 128 : 0) | (c.intr ? 512 : 0) | (c.df ? 1024 : 0) | (c.of ? 2048 : 0);
function setFlags(c: Cpu, v: number): void {
  [c.cf, c.pf, c.af, c.zf, c.sf, c.intr, c.df, c.of] = [1, 4, 16, 64, 128, 512, 1024, 2048].map((b) => (v & b) !== 0);
}

/** The sixteen conditions, two by two: each and its opposite. */
function holds(c: Cpu, k: number): boolean {
  const is = [c.of, c.cf, c.zf, c.cf || c.zf, c.sf, c.pf, c.sf !== c.of, c.zf || c.sf !== c.of][k >> 1];
  return is !== ((k & 1) === 1);
}

/** Executes one instruction. False when there is nothing more to execute for now. */
export function exec(c: Cpu, m: Uint8Array): boolean {
  if (c.halted || c.fault !== null || c.asks || c.sleep > 0) return false;
  const at = ((c.cs << 4) + c.ip) & 0xfffff;
  const d = next(m, at, c.ip);
  if (!d) {
    c.fault = `unsupported: ${unknown(m[at])}`;
    return false;
  }
  const from = c.ip;
  c.ip = (c.ip + d.len) & 0xffff;
  c.steps++;
  const { name, code, kinds } = d.form;
  const [p, q] = d.places;
  const wide = p !== undefined && (p.t === 'r16' || p.t === 'm16' || p.t === 'seg');
  switch (name) {
    case 'mov': set(c, m, p, get(c, m, q)); break;
    case 'add': set(c, m, p, plus(c, get(c, m, p), get(c, m, q), 0, wide)); break;
    case 'adc': set(c, m, p, plus(c, get(c, m, p), get(c, m, q), c.cf ? 1 : 0, wide)); break;
    case 'sub': set(c, m, p, minus(c, get(c, m, p), get(c, m, q), 0, wide)); break;
    case 'sbb': set(c, m, p, minus(c, get(c, m, p), get(c, m, q), c.cf ? 1 : 0, wide)); break;
    case 'cmp': minus(c, get(c, m, p), get(c, m, q), 0, wide); break;
    case 'and': set(c, m, p, logic(c, get(c, m, p) & get(c, m, q), wide)); break;
    case 'or': set(c, m, p, logic(c, get(c, m, p) | get(c, m, q), wide)); break;
    case 'xor': set(c, m, p, logic(c, get(c, m, p) ^ get(c, m, q), wide)); break;
    case 'test': logic(c, get(c, m, p) & get(c, m, q), wide); break;
    case 'inc': case 'dec': {
      const { cf } = c;
      set(c, m, p, (name === 'inc' ? plus : minus)(c, get(c, m, p), 1, 0, wide));
      c.cf = cf;
      break;
    }
    case 'neg': set(c, m, p, minus(c, 0, get(c, m, p), 0, wide)); break;
    case 'not': set(c, m, p, ~get(c, m, p) & (wide ? 0xffff : 0xff)); break;
    case 'mul': case 'imul': {
      if (q) {
        const r = signed(get(c, m, q), true) * signed(get(c, m, d.places[2] ?? p), true);
        set(c, m, p, r & 0xffff);
        c.cf = c.of = r !== signed(r, true);
        break;
      }
      const by = get(c, m, p);
      const one = wide ? c.ax : c.ax & 0xff;
      const r = name === 'mul' ? one * by : signed(one, wide) * signed(by, wide);
      if (wide) (c.ax = r & 0xffff), (c.dx = Math.floor(r / 0x10000) & 0xffff);
      else c.ax = r & 0xffff;
      c.cf = c.of = name === 'mul' ? r > (wide ? 0xffff : 0xff) : r !== signed(r, wide);
      break;
    }
    case 'div': case 'idiv': {
      const by = name === 'div' ? get(c, m, p) : signed(get(c, m, p), wide);
      const all = wide ? c.dx * 0x10000 + c.ax : c.ax;
      const top = name === 'div' ? all : wide ? all | 0 : signed(all, true);
      const r = Math.trunc(top / by);
      const [least, most] = name === 'div' ? [0, wide ? 0xffff : 0xff] : wide ? [-0x8000, 0x7fff] : [-0x80, 0x7f];
      if (!by || r < least || r > most) {
        c.ip = from;
        if (!interrupt(c, m, 0)) c.fault = 'divide error';
        break;
      }
      const left = top - r * by;
      if (wide) (c.ax = r & 0xffff), (c.dx = left & 0xffff);
      else c.ax = (r & 0xff) | ((left & 0xff) << 8);
      break;
    }
    case 'shl': case 'sal': case 'shr': case 'sar': case 'rol': case 'ror': case 'rcl': case 'rcr': set(c, m, p, shift(c, name, get(c, m, p), get(c, m, q), wide)); break;
    case 'cbw': c.ax = signed(c.ax & 0xff, false) & 0xffff; break;
    case 'cwd': c.dx = c.ax & 0x8000 ? 0xffff : 0; break;
    case 'xlatb': c.ax = (c.ax & 0xff00) | m[(((d.seg >= 0 ? c[SEG[d.seg]] : c.ds) << 4) + ((c.bx + (c.ax & 0xff)) & 0xffff)) & 0xfffff]; break;
    case 'aam': {
      const by = get(c, m, p);
      if (!by) {
        c.ip = from;
        if (!interrupt(c, m, 0)) c.fault = 'divide error';
        break;
      }
      c.ax = (Math.floor((c.ax & 0xff) / by) << 8) | ((c.ax & 0xff) % by);
      result(c, c.ax & 0xff, false);
      break;
    }
    case 'aad': c.ax = ((c.ax & 0xff) + (c.ax >> 8) * get(c, m, p)) & 0xff; result(c, c.ax, false); break;
    case 'sahf': setFlags(c, (flags(c) & 0xff00) | (c.ax >> 8)); break;
    case 'lahf': c.ax = (c.ax & 0xff) | ((flags(c) & 0xff) << 8); break;
    case 'lds': case 'les': {
      const at = address(c, q as { base: number; disp: number; seg: number; t: 'm16' });
      const [far, seg] = [rd16(m, at), rd16(m, at + 2)];
      set(c, m, p, far);
      c[name === 'lds' ? 'ds' : 'es'] = seg;
      break;
    }
    case 'xchg': {
      const v = get(c, m, p);
      set(c, m, p, get(c, m, q));
      set(c, m, q, v);
      break;
    }
    case 'lea': set(c, m, p, place(c, q as { base: number; disp: number; seg: number; t: 'm16' })); break;
    case 'push': push(c, m, get(c, m, p)); break;
    case 'pop': set(c, m, p, pop(c, m)); break;
    case 'pusha': {
      const { sp } = c;
      for (const r of R16) push(c, m, r === 'sp' ? sp : c[r]);
      break;
    }
    case 'popa': for (let i = 7; i >= 0; i--) i === 4 ? pop(c, m) : (c[R16[i]] = pop(c, m)); break;
    case 'pushf': push(c, m, flags(c)); break;
    case 'popf': setFlags(c, pop(c, m)); break;
    case 'jmp':
      if (p.t === 'far') c.cs = p.seg;
      c.ip = p.t === 'far' ? p.v : get(c, m, p);
      break;
    case 'call': {
      const to = get(c, m, p);
      if (p.t === 'far') push(c, m, c.cs), (c.cs = p.seg);
      push(c, m, c.ip);
      c.ip = to;
      break;
    }
    case 'ret': case 'retn':
      c.ip = pop(c, m);
      if (p) c.sp = (c.sp + get(c, m, p)) & 0xffff;
      break;
    case 'retf': c.ip = pop(c, m); c.cs = pop(c, m); break;
    case 'iret': c.ip = pop(c, m); c.cs = pop(c, m); setFlags(c, pop(c, m)); break;
    case 'loop': case 'loope': case 'loopz': case 'loopne': case 'loopnz':
      c.cx = (c.cx - 1) & 0xffff;
      if (c.cx && (name === 'loop' || c.zf === (name === 'loope' || name === 'loopz'))) c.ip = get(c, m, p);
      break;
    case 'jcxz': if (!c.cx) c.ip = get(c, m, p); break;
    case 'int': bios(c, m, get(c, m, p), from); break;
    case 'int3': c.trap = true; break;
    case 'in': {
      const port = get(c, m, q);
      set(c, m, p, port === 0x3fd ? 0x20 : port === 0x3f8 ? 0 : port === 0x64 ? (c.keys.length ? 1 : 0) : port === 0x60 ? (c.keys[0] ?? 0) >> 8 : wide ? 0xffff : 0xff);
      break;
    }
    case 'out': if (get(c, m, p) === 0x3f8) c.serial = add(c.serial, get(c, m, q) & 0xff); break;
    case 'cli': c.intr = false; break;
    case 'sti': c.intr = true; break;
    case 'cld': c.df = false; break;
    case 'std': c.df = true; break;
    case 'clc': c.cf = false; break;
    case 'stc': c.cf = true; break;
    case 'cmc': c.cf = !c.cf; break;
    case 'hlt': c.halted = true; c.ip = from; break; // stays on hlt, as a debugger shows it
    case 'nop': break;
    default:
      if (kinds[0] === 'rel8' || kinds[0] === 'rel16') {
        if (holds(c, code[code.length - 1] & 15)) c.ip = get(c, m, p);
      } else strings(c, m, d, name);
  }
  return true;
}

/** What lods, stos, movs, cmps and scas do, once or as often as CX says. */
function strings(c: Cpu, m: Uint8Array, d: Decoded, name: string): void {
  const wide = name.endsWith('w');
  const by = (wide ? 2 : 1) * (c.df ? -1 : 1);
  const load = (a: number) => (wide ? rd16(m, a) : m[a & 0xfffff]);
  const store = (a: number, v: number) => (wide ? word(m, a, v) : poke(m, a, v & 0xff));
  const [from, to] = [(d.seg >= 0 ? c[SEG[d.seg]] : c.ds) << 4, c.es << 4];
  const kind = name.slice(0, 4);
  while (!d.rep || c.cx) {
    const acc = wide ? c.ax : c.ax & 0xff;
    if (kind === 'lods') c.ax = wide ? load(from + c.si) : (c.ax & 0xff00) | load(from + c.si);
    else if (kind === 'stos') store(to + c.di, acc);
    else if (kind === 'movs') store(to + c.di, load(from + c.si));
    else if (kind === 'cmps') minus(c, load(from + c.si), load(to + c.di), 0, wide);
    else minus(c, acc, load(to + c.di), 0, wide);
    if (kind !== 'stos' && kind !== 'scas') c.si = (c.si + by) & 0xffff;
    if (kind !== 'lods') c.di = (c.di + by) & 0xffff;
    if (!d.rep) break;
    c.cx = (c.cx - 1) & 0xffff;
    if ((kind === 'cmps' || kind === 'scas') && c.zf !== (d.rep === 0xf3)) break;
  }
}

/** Executes one instruction. Returns it, or null when there is nothing more to execute. */
export function step(c: Cpu, m: Uint8Array): Ins | null {
  if (c.halted || c.fault || c.asks) return null;
  const i = decode(m, ((c.cs << 4) + c.ip) & 0xfffff, c.ip);
  c.sleep = 0;
  exec(c, m);
  return i;
}

/** Runs until the machine halts, or asks for a key, or a step limit, to be safe. Nobody waits here. */
export function run(c: Cpu, m: Uint8Array, limit = 10000): Cpu {
  for (let n = 0; n < limit; n++) {
    c.sleep = 0;
    if (!exec(c, m)) break;
  }
  return c;
}

/** The clock ticks. It wakes a processor that waits for an interrupt. */
export function tick(c: Cpu, m: Uint8Array): void {
  c.ticks++;
  word(m, 0x46c, c.ticks & 0xffff);
  word(m, 0x46e, (c.ticks >> 16) & 0xffff);
  if (c.halted && c.intr) {
    c.halted = false;
    c.ip = (c.ip + 1) & 0xffff;
  }
}
/** A key is pressed: its scan code, and its character or 0. */
export function press(c: Cpu, scan: number, char: number): void {
  if (c.keys.length < 15) c.keys.push(((scan & 0xff) << 8) | (char & 0xff));
  c.asks = false;
}

// ---- the BIOS -----------------------------------------------------------------------------------------

/** Calls what a program has put into the table of interrupts itself. False: there is nothing. */
function interrupt(c: Cpu, m: Uint8Array, n: number): boolean {
  const [ip, cs] = [rd16(m, n * 4), rd16(m, n * 4 + 2)];
  if (!ip && !cs) return false;
  push(c, m, flags(c));
  push(c, m, c.cs);
  push(c, m, c.ip);
  c.intr = false;
  [c.cs, c.ip] = [cs, ip];
  return true;
}

const add = (all: string, code: number) => (all.length > 40000 ? all.slice(-20000) : all) + String.fromCharCode(code);
const al = (c: Cpu, v: number) => (c.ax = (c.ax & 0xff00) | v);
const ah = (c: Cpu, v: number) => (c.ax = (c.ax & 0xff) | (v << 8));

function bios(c: Cpu, m: Uint8Array, n: number, from: number): void {
  if (interrupt(c, m, n)) return;
  const [f, a] = [c.ax >> 8, c.ax & 0xff];
  const no = (what = '') => {
    c.fault = `unsupported: int ${h(n, 2)}${what}`;
    c.ip = from;
  };
  if (n === 0x10) {
    if (!video(c, m, f, a)) no(` with ah = ${h(f, 2)}`);
  } else if (n === 0x16) {
    if (f === 0 || f === 0x10) {
      const k = c.keys.shift();
      // It comes back to this instruction until there is a key.
      if (k === undefined) (c.asks = true), (c.ip = from), c.steps--;
      else c.ax = k;
    } else if (f === 1 || f === 0x11) {
      c.zf = !c.keys.length;
      if (c.keys.length) c.ax = c.keys[0];
    } else if (f === 2) al(c, 0);
    else no(` with ah = ${h(f, 2)}`);
  } else if (n === 0x13) {
    if (f === 0) (c.cf = false), ah(c, 0);
    else if (f === 2) {
      // Cylinders of 16 heads with 63 sectors.
      const [cylinder, sector] = [(c.cx >> 8) | ((c.cx & 0xc0) << 2), c.cx & 63];
      const first = (cylinder * 16 + (c.dx >> 8)) * 63 + sector - 1;
      const there = sector > 0 && (first + a) * 512 <= Math.ceil(c.disk.length / 512) * 512;
      if (there) for (let i = 0; i < a * 512; i++) poke(m, (c.es << 4) + ((c.bx + i) & 0xffff), c.disk[first * 512 + i] ?? 0);
      c.cf = !there;
      c.ax = there ? a : 0x0400;
    } else (c.cf = true), ah(c, 1);
  } else if (n === 0x15) {
    if (f === 0x86) (c.sleep = Math.max(1, Math.round(((c.cx << 16) >>> 0) + c.dx) / 1000)), (c.cf = false), ah(c, 0);
    else (c.cf = true), ah(c, 0x86);
  } else if (n === 0x1a) {
    if (f === 0) (c.cx = (c.ticks >> 16) & 0xffff), (c.dx = c.ticks & 0xffff), al(c, 0);
    else c.cf = true;
  } else if (n === 0x12) c.ax = rd16(m, 0x413);
  else no();
}

/** Moves the lines of a part of the screen up or down, or empties it. */
function scroll(m: Uint8Array, [top, left, bottom, right]: number[], by: number, colour: number): void {
  const cols = m[0x44a];
  const cell = (y: number, x: number) => VIDEO + (y * cols + x) * 2;
  const rows = Array.from({ length: bottom - top + 1 }, (_, i) => (by >= 0 ? top + i : bottom - i));
  for (const y of rows)
    for (let x = left; x <= right; x++) {
      const other = y + by;
      const kept = by !== 0 && other >= top && other <= bottom;
      const at = cell(y, x);
      poke(m, at, kept ? m[cell(other, x)] : 32);
      poke(m, at + 1, kept ? m[cell(other, x) + 1] : colour);
    }
}

/** Prints a character where the cursor is, as a teletype would. */
export function type(m: Uint8Array, code: number, colour: number | null = null): void {
  const cols = m[0x44a];
  let [x, y] = [m[0x450], m[0x451]];
  if (code === 13) x = 0;
  else if (code === 10) y++;
  else if (code === 8) x = Math.max(0, x - 1);
  else if (code !== 7) {
    const at = VIDEO + (y * cols + x) * 2;
    poke(m, at, code);
    if (colour !== null) poke(m, at + 1, colour);
    if (++x === cols) (x = 0), y++;
  }
  if (y >= ROWS) scroll(m, [0, 0, ROWS - 1, cols - 1], 1, 7), (y = ROWS - 1);
  m[0x450] = x;
  m[0x451] = y;
}

function video(c: Cpu, m: Uint8Array, f: number, a: number): boolean {
  const cols = m[0x44a];
  const [bh, bl] = [c.bx >> 8, c.bx & 0xff];
  switch (f) {
    case 0x00:
      // On a narrow window the text screen has 40 columns, whatever is asked for.
      if ((a & 0x7f) > 3) return false;
      clear(m, cols);
      return true;
    case 0x01: m[0x461] = c.cx >> 8; return true;
    case 0x02:
      m[0x450] = Math.min(c.dx & 0xff, cols - 1);
      m[0x451] = Math.min(c.dx >> 8, ROWS - 1);
      return true;
    case 0x03: c.dx = (m[0x451] << 8) | m[0x450]; c.cx = 0x0607; return true;
    case 0x05: return true;
    case 0x06: case 0x07: {
      const part = [c.cx >> 8, c.cx & 0xff, Math.min(c.dx >> 8, ROWS - 1), Math.min(c.dx & 0xff, cols - 1)];
      scroll(m, part, a > part[2] - part[0] ? 0 : f === 6 ? a : -a, bh);
      return true;
    }
    case 0x08: c.ax = rd16(m, VIDEO + (m[0x451] * cols + m[0x450]) * 2); return true;
    case 0x09: case 0x0a:
      for (let i = 0, at = VIDEO + (m[0x451] * cols + m[0x450]) * 2; i < c.cx && at < VIDEO + ROWS * cols * 2; i++, at += 2) {
        poke(m, at, a);
        if (f === 9) poke(m, at + 1, bl);
      }
      return true;
    case 0x0e:
      type(m, a);
      c.screen = add(c.screen, a);
      return true;
    case 0x0f: c.ax = (cols << 8) | m[0x449]; c.bx = bl; return true;
    case 0x13: {
      const was = [m[0x450], m[0x451]];
      m[0x450] = c.dx & 0xff;
      m[0x451] = c.dx >> 8;
      for (let i = 0; i < c.cx; i++) {
        const at = (c.es << 4) + ((c.bp + i * (a & 2 ? 2 : 1)) & 0xffff);
        type(m, m[at & 0xfffff], a & 2 ? m[(at + 1) & 0xfffff] : bl);
      }
      if (!(a & 1)) [m[0x450], m[0x451]] = was;
      return true;
    }
    default: return false;
  }
}
