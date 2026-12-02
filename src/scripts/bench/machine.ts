// One emulated PC for the page: the QEMU window and the debugger panel show the same machine, so a
// step in the debugger prints in the QEMU window. It runs the example's real 512 bytes (lib/emu86).
import { makeMemory, reset as resetCpu, step as stepCpu, type Cpu, type Ins, ORG } from '../../lib/emu86';

type Listener = (cpu: Cpu, last: Ins | null) => void;

let mem = makeMemory();
let cpu = resetCpu();
let last: Ins | null = null;
let timer = 0;
const listeners = new Set<Listener>();
export const breakpoints = new Set<number>([ORG]);

const emit = () => {
  for (const f of listeners) f(cpu, last);
  dispatchEvent(new CustomEvent('bench:ip', { detail: { ip: cpu.ip, halted: cpu.halted } }));
};

export const machine = {
  get cpu() {
    return cpu;
  },
  get running() {
    return timer !== 0;
  },
  subscribe(f: Listener) {
    listeners.add(f);
    f(cpu, last);
    return () => listeners.delete(f);
  },
  reset() {
    this.stop();
    mem = makeMemory();
    cpu = resetCpu();
    last = null;
    emit();
  },
  step() {
    this.stop();
    last = stepCpu(cpu, mem);
    emit();
  },
  stop() {
    if (timer) clearInterval(timer);
    timer = 0;
    emit();
  },
  /** Runs at a readable pace until a breakpoint (after the first step), hlt, or `until`. */
  run({ stopAtBreakpoints = true, pace = 28 }: { stopAtBreakpoints?: boolean; pace?: number } = {}) {
    if (timer) return;
    if (cpu.halted) {
      this.reset();
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let first = true;
    const tick = () => {
      for (let n = 0; n < (still ? 10000 : 1); n++) {
        if (cpu.halted || cpu.fault) break;
        if (!first && stopAtBreakpoints && breakpoints.has(cpu.ip)) break;
        first = false;
        last = stepCpu(cpu, mem);
      }
      const done = cpu.halted || !!cpu.fault || (stopAtBreakpoints && breakpoints.has(cpu.ip) && !first);
      if (done || still) {
        clearInterval(timer);
        timer = 0;
      }
      emit();
    };
    timer = window.setInterval(tick, pace);
    emit();
  },
};
