// The one machine of the home page: the terminal builds its disk and gives it orders, the editor shows which
// line it is at, and its window shows its screen. It runs only while it has something to do.
import { bootable, decode, exec, makeMemory, press, REFUSED, reset, tick, type, type Cpu, type Ins } from './emu86';

/** off: no disk was booted yet. halted: nothing can happen any more. stopped: somebody switched it off. */
export type State = 'off' | 'running' | 'paused' | 'waiting' | 'halted' | 'stopped' | 'fault' | 'refused';
/** Why it stopped running. */
export type Stop = 'halted' | 'break' | 'fault' | 'refused' | 'stopped' | 'paused' | 'stepped';

/** What it prints before it boots. It does not pass for the BIOS of a real PC. */
const HELLO = 'The small PC of this page\r\n639 KB of memory, one disk\r\n\r\nBooting from Hard Disk...\r\n';

/** Milliseconds between two ticks of a PC's clock. */
const TICK = 54.925;
/** How many instructions a picture has time for. */
const PACE = 40000;

export class Machine {
  state: State = 'off';
  disk: Uint8Array | null = null;
  cpu: Cpu = reset(new Uint8Array(0));
  mem: Uint8Array = makeMemory(new Uint8Array(0));
  readonly breaks = new Set<number>();
  /** The text screen has 80 columns, or 40 where 80 would be too small to read. */
  cols = 80;
  /** Nobody is watching: it does at once what it would show letter by letter. */
  quick = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private clock = 0;
  private sent = 0;
  private drawn = 0;
  private views = new Set<() => void>();
  private onSerial: ((text: string) => void) | null = null;
  private onStop: ((why: Stop) => void) | null = null;

  /** Told after everything that can be seen has changed. */
  view(f: () => void): void {
    this.views.add(f);
  }
  private tell(): void {
    for (const f of this.views) f();
  }
  /** Somebody has changed the breakpoints. */
  changed(): void {
    this.tell();
  }

  /** Puts a disk in. It is booted the next time. */
  load(bytes: Uint8Array): void {
    this.disk = bytes.slice();
  }

  /** Switches it on, with what the BIOS prints. */
  boot(): void {
    this.halt();
    const disk = this.disk ?? new Uint8Array(0);
    this.mem = makeMemory(disk, this.cols);
    this.cpu = reset(disk);
    this.sent = this.drawn = 0;
    for (const c of HELLO) type(this.mem, c.charCodeAt(0));
    this.state = 'paused';
    if (!bootable(this.mem)) {
      for (const c of REFUSED) type(this.mem, c.charCodeAt(0));
      this.state = 'refused';
    }
    this.tell();
  }

  /** Lets it run until it stops by itself, at a breakpoint, or somebody stops it. */
  run(serial: (text: string) => void, stop: (why: Stop) => void): void {
    if (this.state === 'refused') return stop('refused');
    this.onSerial = serial;
    this.onStop = stop;
    this.state = 'running';
    this.clock = performance.now();
    // A breakpoint it stands on does not hold it.
    this.one();
    for (let k = 0; k < 50 && this.quick && this.onStop; k++) this.slice();
    if (!this.onStop) return;
    this.timer = setInterval(() => this.slice(), 16);
    this.tell();
  }
  get busy(): boolean {
    return this.timer !== null;
  }

  private one(): boolean {
    this.cpu.trap = false;
    const went = exec(this.cpu, this.mem);
    if (this.cpu.serial.length !== this.sent) {
      const { serial } = this.cpu;
      this.onSerial?.(serial.length > this.sent ? serial.slice(this.sent) : serial.slice(-1));
      this.sent = serial.length;
    }
    return went;
  }

  private slice(): void {
    const now = performance.now();
    // A page that was asleep does not make up for it.
    if (now - this.clock > 1000) this.clock = now - TICK;
    while (now - this.clock >= TICK) {
      this.clock += TICK;
      tick(this.cpu, this.mem);
      if (this.cpu.sleep > 0) this.cpu.sleep = Math.max(0, this.cpu.sleep - TICK);
    }
    // Text appears as fast as somebody can follow: a few letters in each picture, more the longer it is.
    let letters = this.quick ? Infinity : 2 + (this.drawn >> 5);
    const until = now + 7;
    for (let n = 0; n < PACE; n++) {
      const was = this.cpu.screen.length + this.cpu.serial.length;
      const { ip } = this.cpu;
      if (!this.one()) break;
      if (this.cpu.trap || (this.breaks.has(this.cpu.ip) && !this.cpu.cs)) return this.end('break');
      if (this.cpu.ip === ip && !this.cpu.asks) {
        this.cpu.halted = true;
        this.cpu.intr = false;
        break;
      }
      if (this.cpu.screen.length + this.cpu.serial.length !== was && (this.drawn++, --letters <= 0)) break;
      if ((n & 1023) === 1023 && performance.now() > until) break;
    }
    const { cpu } = this;
    if (cpu.fault !== null) return this.end('fault');
    if (cpu.halted && !cpu.intr) return this.end('halted');
    const state = cpu.asks ? 'waiting' : 'running';
    this.state = state;
    this.tell();
  }

  private end(why: Stop): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.state = why === 'break' || why === 'stepped' ? 'paused' : why;
    const f = this.onStop;
    this.onStop = this.onSerial = null;
    this.tell();
    f?.(why);
  }
  /** Somebody stops it. */
  stop(): void {
    if (this.timer) this.end('stopped');
  }
  private halt(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.onStop = this.onSerial = null;
  }

  /** Executes one instruction and says which. Null: it cannot. */
  step(serial: (text: string) => void): Ins | null {
    if (this.state !== 'paused' && this.state !== 'stopped') return null;
    this.onSerial = serial;
    const i = decode(this.mem, ((this.cpu.cs << 4) + this.cpu.ip) & 0xfffff, this.cpu.ip);
    const { ip } = this.cpu;
    this.cpu.sleep = 0;
    this.one();
    this.onSerial = null;
    this.state = this.cpu.fault !== null ? 'fault' : (this.cpu.halted || (this.cpu.ip === ip && !this.cpu.asks)) && !this.cpu.intr ? 'halted' : 'paused';
    this.tell();
    return i;
  }
  /** The instruction it is at. */
  get next(): Ins {
    return decode(this.mem, ((this.cpu.cs << 4) + this.cpu.ip) & 0xfffff, this.cpu.ip);
  }

  /** A key goes to the guest. */
  key(scan: number, char: number): void {
    if (this.state !== 'running' && this.state !== 'waiting') return;
    press(this.cpu, scan, char);
  }
}
