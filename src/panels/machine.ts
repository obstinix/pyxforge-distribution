// The five panels show one machine. This holds it: the panels send it orders and draw what it says.
import { BOOT_BIN } from './bootbin';
import { bootable, decode, listing, makeMemory, ORG, REFUSED, reset, run, step, type Cpu, type Ins } from './emu86';

export interface Moment {
  cpu: Cpu;
  was: Cpu | null; // before this step, to show what it changed
  next: Ins;
  done: Ins | null;
  running: boolean;
  /** Counts the times a byte was typed over. */
  version: number;
}
/** Nothing sensible needs more: a sector that loops for ever is paused here. */
const LIMIT = 20000;
type Listener = (m: Moment) => void;

class Machine {
  private mem = makeMemory();
  private cpu = reset();
  private was: Cpu | null = null;
  private done: Ins | null = null;
  private timer = 0;
  private listeners = new Set<Listener>();
  private version = 0;
  readonly breaks = new Set<number>();
  /** The bytes a visitor has typed over, by their offset in the sector. */
  readonly typed = new Map<number, number>();

  get now(): Moment {
    return { cpu: this.cpu, was: this.was, next: decode(this.mem, this.cpu.ip), done: this.done, running: this.timer !== 0, version: this.version };
  }
  /** What memory holds from an address on. */
  peek(at: number, n: number): number[] {
    return [...this.mem.subarray(at, at + n)];
  }
  listen(f: Listener): void {
    this.listeners.add(f);
    f(this.now);
  }
  private tell(): void {
    const m = this.now;
    for (const f of this.listeners) f(m);
  }
  private one(): void {
    this.was = { ...this.cpu };
    this.done = step(this.cpu, this.mem);
  }
  step(): void {
    this.stop();
    if (this.cpu.halted || this.cpu.fault) this.reset();
    this.one();
    this.tell();
  }
  /** Runs at a pace that can be watched, up to a breakpoint, the end, or where `until` says. */
  go(fast = false, until?: (c: Cpu) => boolean, pace = 9): void {
    if (this.timer) return this.pause();
    if (this.cpu.halted || this.cpu.fault) this.reset();
    if (fast) {
      if (until) for (let n = 0; n < LIMIT && !until(this.cpu) && !this.cpu.halted && !this.cpu.fault; n++) this.one();
      else run(this.cpu, this.mem, LIMIT);
      this.tell();
      return;
    }
    this.timer = window.setInterval(() => {
      for (let i = 0; i < pace; i++) {
        this.one();
        if (this.cpu.halted || this.cpu.fault || this.breaks.has(this.cpu.ip) || this.cpu.steps >= LIMIT || until?.(this.cpu)) {
          this.stop();
          break;
        }
      }
      this.tell();
    }, 28);
    this.tell();
  }
  pause(): void {
    this.stop();
    this.tell();
  }
  private stop(): void {
    clearInterval(this.timer);
    this.timer = 0;
  }
  reset(): void {
    this.stop();
    this.mem = makeMemory(this.typed);
    this.cpu = reset();
    if (!bootable(this.mem)) {
      this.cpu.fault = 'refused';
      this.cpu.screen = REFUSED;
    }
    this.was = this.done = null;
    this.tell();
  }
  /** Types over one byte of the sector and starts again from it. */
  type(offset: number, value: number): void {
    if (value === BOOT_BIN[offset]) this.typed.delete(offset);
    else this.typed.set(offset, value);
    this.version++;
    this.reset();
  }
  /** Types over several bytes at once. */
  write(bytes: ReadonlyMap<number, number>): void {
    for (const [i, v] of bytes) v === BOOT_BIN[i] ? this.typed.delete(i) : this.typed.set(i, v);
    this.version++;
    this.reset();
  }
  /** The sector as it was built. */
  restore(): void {
    this.typed.clear();
    this.version++;
    this.reset();
  }
  /** The instruction at an address, and the program, as they are on the disk now. */
  decodeAt(at: number): Ins {
    return decode(makeMemory(this.typed), at);
  }
  listing(): Ins[] {
    return listing(makeMemory(this.typed));
  }
  toggleBreak(at: number): boolean {
    if (this.breaks.delete(at)) return false;
    this.breaks.add(at);
    return true;
  }
}
export const machine = new Machine();
export { ORG };
