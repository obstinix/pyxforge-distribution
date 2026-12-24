// The tutorial's own boot sector beside the text: each step of the tutorial shows it as it is then.
import { $, $$ } from '../ui/env';
import { BOOT_BIN } from './bootbin';
import { decode, listing, makeMemory, ORG, reset, run, step, type Cpu } from './emu86';
import { BIOS, vga } from './vga';

const root = $('[data-follow]');
if (root) {
  const hex = (n: number, w = 4) => n.toString(16).padStart(w, '0');
  const show = vga($<HTMLCanvasElement>('canvas', root)!, () => {}, 40);
  const [next, says, bytes, button] = [$('[data-next]', root)!, $('[data-says]', root)!, $('[data-bytes-of]', root)!, $<HTMLButtonElement>('[data-do]', root)!];
  const INT = listing(makeMemory()).find((i) => i.text === 'int 0x10')!.at;
  let [cpu, mem] = [reset(), makeMemory()];
  let was: Cpu | null = null;
  const on = () => {
    was = { ...cpu };
    step(cpu, mem);
  };
  const dump = (from: number, n: number) => Array.from({ length: n }, (_, k) => `${hex(from + k * 8)}  ${[...mem.subarray(from + k * 8, from + k * 8 + 8)].map((b) => hex(b, 2)).join(' ')}`).join('\n');
  const draw = (text: string, data = '', act = '') => {
    // Until it is booted there is no screen to show.
    $('.tube', root)!.hidden = !!data;
    bytes.hidden = !data;
    bytes.textContent = data;
    for (const r of ['ip', 'ax', 'si', 'sp'] as const) {
      const el = $(`[data-r="${r}"]`, root)!;
      el.textContent = hex(cpu[r]);
      el.classList.toggle('is-changed', !!was && was[r] !== cpu[r]);
    }
    $('dl', root)!.hidden = next.hidden = !!data;
    next.textContent = cpu.halted ? 'hlt' : decode(mem, cpu.ip).text;
    says.textContent = text;
    button.hidden = !act;
    if (act) button.firstElementChild!.textContent = act;
    if (!data) show(BIOS + cpu.screen);
  };
  const fresh = () => ([cpu, mem, was] = [reset(), makeMemory(), null]);
  const onward = () => {
    do on();
    while (!cpu.halted && cpu.ip !== INT && cpu.steps < 9999);
  };
  const paused = () => (cpu.halted ? `Halted after ${cpu.steps} instructions` : `Paused at ${hex(cpu.ip)}, ${cpu.steps} run`);
  const parts: Record<number, () => void> = {
    1: () => draw('Not built yet. This is what boot.asm will become.', dump(ORG, 3)),
    2: () => draw(`${BOOT_BIN.length} bytes. The code ends at 7c30, the message begins at 7c31.`, dump(ORG, 7)),
    3: () => draw('The last bytes of the sector: zeros, and 55 aa.', dump(ORG + 488, 3)),
    4: () => (run(cpu, mem), draw(`Booted. ${paused()}`)),
    5: () => draw(paused(), '', 'Step'),
    6: () => (onward(), draw(paused(), '', 'Continue')),
    7: () => draw('The message in memory, from 7c31 to its zero.', dump(ORG + 0x31, 4)),
    8: () => (run(cpu, mem), draw('Your words will be here.')),
  };
  let at = 0;
  button.addEventListener('click', () => {
    if (cpu.halted) fresh();
    at === 6 ? onward() : on();
    draw(paused(), '', at === 6 ? 'Continue' : 'Step');
  });
  const heads = $$('.prose h2[id]').map((h) => ({ h, n: Number(/\d+/.exec(h.textContent!)?.[0]) })).filter((x) => x.n);
  const read = () => {
    const line = innerHeight * 0.4;
    const n = heads.filter((x) => x.h.getBoundingClientRect().top < line).at(-1)?.n ?? 1;
    if (n === at) return;
    at = n;
    fresh();
    parts[n]?.();
  };
  addEventListener('scroll', read, { passive: true });
  read();
}
