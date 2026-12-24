// A tiny 8086 real-mode emulator for the instructions in examples/boot-sector/build/boot.bin, and some
// more that are useful to somebody who types over its bytes. The debugger panel steps through the 512
// bytes with it: disassembly, registers and flags come from executing them, not from a script. Anything
// outside this set stops the machine with "unsupported", which the tests prove never happens on the
// real bytes.
//
// The machine around the program is the minimum the boot sector touches: BIOS int 0x10 AH=0x0E
// (teletype to the screen) and the COM1 UART at 0x3F8 (its line status register at 0x3FD always
// reports the transmitter ready, as QEMU's does).
import { BOOT_BIN } from './bootbin';

export const ORG = 0x7c00;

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
  fs: number;
  gs: number;
  ip: number;
  zf: boolean;
  sf: boolean;
  intr: boolean; // IF
  halted: boolean;
  fault: string | null;
  screen: string;
  serial: string;
  steps: number;
}

const h = (n: number, w = 4) => '0x' + n.toString(16).padStart(w, '0');
const s8 = (b: number) => (b & 0x80 ? b - 0x100 : b);

/** Memory as the BIOS leaves it: the sector at 0x7C00, with the bytes a visitor has typed over. */
export function makeMemory(typed: ReadonlyMap<number, number> = new Map()): Uint8Array {
  const mem = new Uint8Array(0x10000); // the first 64 KiB is all this program reaches
  mem.set(BOOT_BIN, ORG);
  for (const [i, v] of typed) mem[ORG + i] = v;
  return mem;
}

/** A BIOS boots a disk only when its first sector ends in 55 AA. */
export const bootable = (m: Uint8Array): boolean => m[ORG + 510] === 0x55 && m[ORG + 511] === 0xaa;
/** What SeaBIOS, the BIOS that QEMU brings, prints otherwise: read from QEMU's screen with such a sector. */
export const REFUSED = 'Boot failed: not a bootable disk\r\n\r\nBooting from Floppy...\r\nBoot failed: could not read the boot disk\r\n\r\nBooting from DVD/CD...\r\nBoot failed: Could not read from CDROM (code 0003)\r\nNo bootable device.';

export function reset(): Cpu {
  // As the BIOS hands over: CS:IP = 0000:7C00, DL = boot drive 0x80; other registers as QEMU's
  // SeaBIOS leaves them are not specified, so they start at zero here.
  return { ax: 0, bx: 0, cx: 0, dx: 0x0080, si: 0, di: 0, sp: 0x6f00, bp: 0, cs: 0, ds: 0, es: 0, ss: 0, fs: 0, gs: 0, ip: ORG, zf: false, sf: false, intr: false, halted: false, fault: null, screen: '', serial: '', steps: 0 };
}

const REG = ['ax', 'cx', 'dx', 'bx', 'sp', 'bp', 'si', 'di'] as const;
/** Arithmetic on AL with one byte. */
const ALU: Record<number, string> = { 0x04: 'add', 0x0c: 'or', 0x24: 'and', 0x2c: 'sub', 0x34: 'xor', 0x3c: 'cmp' };

const rd16 = (m: Uint8Array, a: number) => m[a & 0xffff] | (m[(a + 1) & 0xffff] << 8);

/** Decodes the instruction at a linear address. */
export function decode(m: Uint8Array, at: number): Ins {
  const b = m[at];
  const ins = (len: number, text: string): Ins => ({ at, len, bytes: Array.from(m.slice(at, at + len)), text });
  if (b >= 0x40 && b < 0x50) return ins(1, `${b < 0x48 ? 'inc' : 'dec'} ${REG[b & 7]}`);
  if (b >= 0xb8 && b < 0xc0) return ins(3, `mov ${REG[b & 7]}, ${h(rd16(m, at + 1))}`);
  if (ALU[b]) return ins(2, `${ALU[b]} al, ${h(m[at + 1], 2)}`);
  switch (b) {
    case 0x90: return ins(1, 'nop');
    case 0xb0: return ins(2, `mov al, ${h(m[at + 1], 2)}`);
    case 0x75: return ins(2, `jnz ${h((at + 2 + s8(m[at + 1])) & 0xffff)}`);
    case 0xfa: return ins(1, 'cli');
    case 0xfb: return ins(1, 'sti');
    case 0xf4: return ins(1, 'hlt');
    case 0xac: return ins(1, 'lodsb');
    case 0x50: return ins(1, 'push ax');
    case 0x58: return ins(1, 'pop ax');
    case 0xec: return ins(1, 'in al, dx');
    case 0xee: return ins(1, 'out dx, al');
    case 0xc3: return ins(1, 'ret');
    case 0x31: return m[at + 1] === 0xc0 ? ins(2, 'xor ax, ax') : ins(1, 'db ' + h(b, 2));
    case 0x84: return m[at + 1] === 0xc0 ? ins(2, 'test al, al') : ins(1, 'db ' + h(b, 2));
    case 0x8e: {
      const r = ({ 0xd8: 'ds', 0xc0: 'es', 0xd0: 'ss' } as Record<number, string>)[m[at + 1]];
      return r ? ins(2, `mov ${r}, ax`) : ins(1, 'db ' + h(b, 2));
    }
    case 0xb4: return ins(2, `mov ah, ${h(m[at + 1], 2)}`);
    case 0xa8: return ins(2, `test al, ${h(m[at + 1], 2)}`);
    case 0xcd: return ins(2, `int ${h(m[at + 1], 2)}`);
    case 0x74: return ins(2, `jz ${h((at + 2 + s8(m[at + 1])) & 0xffff)}`);
    case 0xeb: return ins(2, `jmp ${h((at + 2 + s8(m[at + 1])) & 0xffff)}`);
    case 0xe8: return ins(3, `call ${h((at + 3 + ((rd16(m, at + 1) << 16) >> 16)) & 0xffff)}`);
    default: return ins(1, 'db ' + h(b, 2));
  }
}

/** The program as a listing, from 0x7C00 up to (not including) the message. */
export function listing(m: Uint8Array, end = ORG + 0x31): Ins[] {
  const out: Ins[] = [];
  for (let a = ORG; a < end; ) {
    const i = decode(m, a);
    out.push(i);
    a += i.len;
  }
  return out;
}

/** Executes one instruction. Returns the instruction it ran (or null when halted). */
export function step(c: Cpu, m: Uint8Array): Ins | null {
  if (c.halted || c.fault) return null;
  const at = ((c.cs << 4) + c.ip) & 0xfffff;
  const i = decode(m, at);
  const next = (c.ip + i.len) & 0xffff;
  const al = c.ax & 0xff;
  const flagsFrom = (v: number, bits: 8 | 16) => {
    c.zf = v === 0;
    c.sf = !!(v & (bits === 8 ? 0x80 : 0x8000));
  };
  const push = (v: number) => {
    c.sp = (c.sp - 2) & 0xffff;
    const a = ((c.ss << 4) + c.sp) & 0xffff;
    m[a] = v & 0xff;
    m[(a + 1) & 0xffff] = v >> 8;
  };
  const pop = () => {
    const a = ((c.ss << 4) + c.sp) & 0xffff;
    c.sp = (c.sp + 2) & 0xffff;
    return rd16(m, a);
  };
  c.ip = next;
  const op = m[at];
  if (op >= 0x40 && op < 0x50) {
    const r = REG[op & 7];
    c[r] = (c[r] + (op < 0x48 ? 1 : -1)) & 0xffff;
    flagsFrom(c[r], 16);
  } else if (op >= 0xb8 && op < 0xc0) c[REG[op & 7]] = rd16(m, at + 1);
  else if (ALU[op]) {
    const by = m[at + 1];
    const v = { add: al + by, or: al | by, and: al & by, sub: al - by, xor: al ^ by, cmp: al - by }[ALU[op]]! & 0xff;
    if (op !== 0x3c) c.ax = (c.ax & 0xff00) | v;
    flagsFrom(v, 8);
  } else switch (op) {
    case 0x90: break;
    case 0xb0: c.ax = (c.ax & 0xff00) | m[at + 1]; break;
    case 0x75: if (!c.zf) c.ip = (next + s8(m[at + 1])) & 0xffff; break;
    case 0xfa: c.intr = false; break;
    case 0xfb: c.intr = true; break;
    case 0xf4: c.halted = true; c.ip = (c.ip - 1) & 0xffff; break; // stays on hlt, as a debugger shows it
    case 0xac: {
      const v = m[((c.ds << 4) + c.si) & 0xffff];
      c.ax = (c.ax & 0xff00) | v;
      c.si = (c.si + 1) & 0xffff;
      break;
    }
    case 0x50: push(c.ax); break;
    case 0x58: c.ax = pop(); break;
    case 0xec: c.ax = (c.ax & 0xff00) | ((c.dx & 0xffff) === 0x3fd ? 0x20 : 0xff); break;
    case 0xee: if ((c.dx & 0xffff) === 0x3f8) c.serial += String.fromCharCode(al); break;
    case 0xc3: c.ip = pop(); break;
    case 0x31: c.ax = 0; flagsFrom(0, 16); break;
    case 0x84: flagsFrom(al & al, 8); break;
    case 0x8e: {
      const r = m[at + 1];
      if (r === 0xd8) c.ds = c.ax;
      else if (r === 0xc0) c.es = c.ax;
      else c.ss = c.ax;
      break;
    }
    case 0xb4: c.ax = (m[at + 1] << 8) | al; break;
    case 0xa8: flagsFrom(al & m[at + 1], 8); break;
    case 0xcd:
      if (m[at + 1] === 0x10 && c.ax >> 8 === 0x0e) c.screen += String.fromCharCode(al);
      else c.fault = `unsupported: int ${h(m[at + 1], 2)}`;
      break;
    case 0x74: if (c.zf) c.ip = (next + s8(m[at + 1])) & 0xffff; break;
    case 0xeb: c.ip = (next + s8(m[at + 1])) & 0xffff; break;
    case 0xe8: push(next); c.ip = (next + ((rd16(m, at + 1) << 16) >> 16)) & 0xffff; break;
    default: c.fault = `unsupported: ${i.text}`; c.ip = (c.ip - i.len) & 0xffff;
  }
  c.steps++;
  return i;
}

/** Runs until the machine halts (or a step limit, to be safe). */
export function run(c: Cpu, m: Uint8Array, limit = 10000): Cpu {
  for (let n = 0; n < limit && !c.halted && !c.fault; n++) step(c, m);
  return c;
}
