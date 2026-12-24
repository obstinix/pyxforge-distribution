// The window of the machine: its screen, one line that says how it is, and the keyboard. What is typed while
// the window has the focus goes to the guest.
import type { Machine } from '../panels/machine';
import { VIDEO } from '../panels/emu86';
import { character, COLOURS, cursor, HIGH, WIDE } from '../panels/screen';
import { $ } from '../ui/env';

/** Each pixel of the screen is drawn this large, so that it stays sharp at sizes between whole pixels. */
const BY = 2;
/** Scan codes of the keys that send no character of their own, and of those that programs ask for. */
const SCAN: Record<string, number> = { Escape: 0x01, Backspace: 0x0e, Tab: 0x0f, Enter: 0x1c, ' ': 0x39, F1: 0x3b, F2: 0x3c, F3: 0x3d, F4: 0x3e, F6: 0x40, F7: 0x41, F8: 0x42, F9: 0x43, F10: 0x44, Home: 0x47, ArrowUp: 0x48, PageUp: 0x49, ArrowLeft: 0x4b, ArrowRight: 0x4d, End: 0x4f, ArrowDown: 0x50, PageDown: 0x51, Insert: 0x52, Delete: 0x53 };
const ROWS_OF_KEYS: [string, number][] = [['1234567890-=', 2], ['qwertyuiop[]', 0x10], ["asdfghjkl;'`", 0x1e], ['\\zxcvbnm,./', 0x2b]];
const SHIFTED = '!@#$%^&*()_+{}:"~|<>?';
const PLAIN = '1234567890-=[];\'`\\,./';
const scan = (key: string): number => {
  const low = SHIFTED.includes(key) ? PLAIN[SHIFTED.indexOf(key)] : key.toLowerCase();
  for (const [row, from] of ROWS_OF_KEYS) if (row.includes(low)) return from + row.indexOf(low);
  return 0;
};
const CHARS: Record<string, number> = { Escape: 27, Backspace: 8, Tab: 9, Enter: 13, ' ': 32 };

export function mountView(root: HTMLElement, machine: Machine): { focus: () => void } {
  const canvas = $<HTMLCanvasElement>('canvas', root)!;
  const keys = $<HTMLTextAreaElement>('textarea', root)!;
  const says = $('[data-state]', root)!;
  const text = $('[data-text]', root)!;
  // Its pixels are written by the processor, so they stay where the processor is.
  const g = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!;
  const inks = COLOURS.map(([r, gr, b]) => 0xff000000 | (b << 16) | (gr << 8) | r);
  let shown = new Uint8Array(0);
  let pic: ImageData;
  let px: Uint32Array;
  let [cols, at] = [0, -1];

  const cell = (i: number, code: number, colours: number, on: boolean) => {
    const c = character(code, colours, on);
    const from = Math.floor(i / cols) * HIGH * BY * canvas.width + (i % cols) * WIDE * BY;
    for (let y = 0; y < HIGH * BY; y++) for (let x = 0; x < WIDE * BY; x++) px[from + y * canvas.width + x] = inks[c[Math.floor(y / BY) * WIDE + Math.floor(x / BY)]];
  };
  /** Draws the cells that are not what they were, all of them at once. */
  const draw = () => {
    const { mem } = machine;
    const now = mem[0x44a];
    if (now !== cols) {
      cols = now;
      canvas.width = cols * WIDE * BY;
      canvas.height = 25 * HIGH * BY;
      canvas.style.aspectRatio = cols > 40 ? '8 / 5' : '4 / 5';
      shown = new Uint8Array(cols * 25 * 2).fill(255);
      pic = g.createImageData(canvas.width, canvas.height);
      px = new Uint32Array(pic.data.buffer);
      at = -1;
    }
    const to = cursor(mem);
    let [first, last] = [cols * 25, -1];
    for (let i = 0; i < cols * 25; i++) {
      const [code, colours] = [mem[VIDEO + i * 2], mem[VIDEO + i * 2 + 1]];
      if (shown[i * 2] === code && shown[i * 2 + 1] === colours && i !== at && i !== to) continue;
      cell(i, code, colours, i === to);
      shown[i * 2] = code;
      shown[i * 2 + 1] = colours;
      if (i < first) first = i;
      last = i;
    }
    at = to;
    if (last < 0) return;
    const top = Math.floor(first / cols) * HIGH * BY;
    g.putImageData(pic, 0, 0, 0, top, canvas.width, (Math.floor(last / cols) + 1) * HIGH * BY - top);
  };

  const hex = (n: number) => n.toString(16).padStart(4, '0');
  const state = () => {
    const { ip } = machine.cpu;
    switch (machine.state) {
      case 'off': return 'Off. Type pyxforge run in the terminal.';
      case 'running': return 'Running';
      case 'waiting': return root.contains(document.activeElement) ? 'It waits for a key' : 'It waits for a key. Click here and type.';
      case 'paused': return `Paused at ${hex(ip)}`;
      case 'halted': return `Halted at ${hex(ip)}`;
      case 'stopped': return `Stopped at ${hex(ip)}`;
      case 'fault': return `It cannot go on at ${hex(ip)}`;
      case 'refused': return 'Nothing to boot';
    }
  };
  /** What stands on the screen, for those who do not see it. */
  const read = () => {
    const { mem } = machine;
    const rows = Array.from({ length: 25 }, (_, y) => String.fromCharCode(...Array.from({ length: cols }, (_, x) => mem[VIDEO + (y * cols + x) * 2] || 32)).trimEnd());
    text.textContent = rows.join('\n').trimEnd();
  };
  let [asked, later] = [0, 0];
  const update = () => {
    // Several changes in one picture are drawn once.
    asked ||= requestAnimationFrame(() => {
      asked = 0;
      draw();
      const now = state();
      if (says.textContent !== now) says.textContent = now;
      later ||= window.setTimeout(() => ((later = 0), read()), 300);
    });
  };
  machine.view(update);

  keys.addEventListener('keydown', (e) => {
    // Escape leads out of every window of the desk: see desk.ts. The browser keeps its own keys.
    if (e.key === 'Escape' || e.key === 'Tab' || e.metaKey || e.altKey || e.isComposing) return;
    // The browser would take back what was typed last anywhere on the page.
    if (e.ctrlKey && /^[zy]$/i.test(e.key)) e.preventDefault();
    const live = machine.state === 'running' || machine.state === 'waiting';
    if (!live) return;
    if (e.ctrlKey) {
      if (!/^[a-z]$/i.test(e.key) || 'rtwn'.includes(e.key.toLowerCase())) return;
      e.preventDefault();
      return machine.key(scan(e.key), e.key.toUpperCase().charCodeAt(0) - 64);
    }
    if (e.key.length === 1 && e.key.charCodeAt(0) < 256) {
      e.preventDefault();
      machine.key(SCAN[e.key] ?? scan(e.key), e.key.charCodeAt(0));
    } else if (e.key in SCAN) {
      e.preventDefault();
      machine.key(SCAN[e.key], CHARS[e.key] ?? 0);
    }
  });
  // The keyboard of a phone sends texts, not keys.
  keys.addEventListener('input', () => {
    for (const c of keys.value) machine.key(c === '\n' ? 0x1c : scan(c), c === '\n' ? 13 : c.charCodeAt(0));
    keys.value = '';
  });
  for (const kind of ['focus', 'blur']) keys.addEventListener(kind, update);
  $('.screen', root)!.addEventListener('click', () => keys.focus({ preventScroll: true }));
  draw();
  canvas.hidden = false;
  read();
  $('.screen', root)!.classList.add('is-live');
  update();
  return { focus: () => keys.focus({ preventScroll: true }) };
}
