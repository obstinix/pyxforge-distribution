// The five panels show one machine. This holds it: the panels send it orders and draw what it says.
import { decode, makeMemory, ORG, reset, run, step, type Cpu, type Ins } from './emu86';

export interface Moment {
  cpu: Cpu;
  was: Cpu | null; // before this step, to show what it changed
  next: Ins;
  done: Ins | null;
  running: boolean;
}
type Listener = (m: Moment) => void;

class Machine {
  private mem = makeMemory();
  private cpu = reset();
  private was: Cpu | null = null;
  private done: Ins | null = null;
  private timer = 0;
  private listeners = new Set<Listener>();
  readonly breaks = new Set<number>();

  get now(): Moment {
    return { cpu: this.cpu, was: this.was, next: decode(this.mem, this.cpu.ip), done: this.done, running: this.timer !== 0 };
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
    if (this.cpu.halted) this.reset();
    this.one();
    this.tell();
  }
  /** Runs at a pace that can be watched, up to a breakpoint or the end. */
  go(fast = false): void {
    if (this.timer) return this.pause();
    if (this.cpu.halted) this.reset();
    if (fast) {
      run(this.cpu, this.mem);
      this.tell();
      return;
    }
    this.timer = window.setInterval(() => {
      for (let i = 0; i < 9; i++) {
        this.one();
        if (this.cpu.halted || this.cpu.fault || this.breaks.has(this.cpu.ip)) {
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
    this.mem = makeMemory();
    this.cpu = reset();
    this.was = this.done = null;
    this.tell();
  }
  toggleBreak(at: number): boolean {
    if (this.breaks.delete(at)) return false;
    this.breaks.add(at);
    return true;
  }
}
export const machine = new Machine();
const fresh = makeMemory();
/** The instruction at an address, as it was assembled. */
export const decodeAt = (at: number): Ins => decode(fresh, at);
export { ORG };
