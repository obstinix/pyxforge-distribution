// What controls are made of. A canvas is laid into a control while something happens to it and removed
// afterwards. Each kind has its own way:
//   eat      the rim of the solid surface comes apart into the characters it is made of, which run around
//            it, and more of it around the pointer
//   scatter  the outline becomes a train of characters that step aside for the pointer
//   settle   (tabs) characters shuffle under the label until they are a line
//   flip     (the switch between designs) bits flip across it
// Cells under a label stay solid or empty, so a label is always read on a plain ground.
import { $$, calm, theme } from './env';

const CW = 7;
const CH = 13;
const FACE = { source: 'PF Source', binary: 'PF Binary' };

interface Cell {
  x: number;
  y: number;
  ch: string;
  e: number; // how far this cell is from solid, 0 to 1
  safe: boolean;
  r: number;
}

class Surface {
  private canvas = document.createElement('canvas');
  private g = this.canvas.getContext('2d')!;
  private cells: Cell[] = [];
  private raf = 0;
  private near = false;
  private at: [number, number] = [-999, -999];
  private rings: { x: number; y: number; t: number; out: boolean }[] = [];
  private w = 0;
  private h = 0;
  private col = { main: '', ground: '', text: '', edge: '', lit: '' };
  private last = 0;
  private begun = 0;
  /** The text that runs around the outline: a whole number of times, evenly spaced. */
  private train = '';

  constructor(private el: HTMLElement, private kind: string, private chars: string) {
    this.canvas.className = 'fx';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.dataset.noSnapshot = '';
    el.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && this.enter(e));
    el.addEventListener('pointermove', (e) => this.move(e));
    el.addEventListener('pointerleave', () => this.leave());
    el.addEventListener('pointerdown', (e) => this.press(e));
    el.addEventListener('focus', () => el.matches(':focus-visible') && this.sweep());
    el.addEventListener('blur', () => !this.near && this.leave());
    new MutationObserver(() => el.getAttribute('aria-busy') === 'true' && this.start()).observe(el, { attributeFilter: ['aria-busy'] });
  }

  private local(e: PointerEvent): [number, number] {
    const r = this.canvas.isConnected ? this.canvas.getBoundingClientRect() : this.el.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  private enter(e: PointerEvent): void {
    this.near = true;
    this.at = this.local(e);
    this.start();
  }
  private move(e: PointerEvent): void {
    this.at = this.local(e);
  }
  private leave(): void {
    this.near = false;
  }
  private press(e: PointerEvent): void {
    this.at = this.local(e);
    this.start();
    this.rings.push({ x: this.at[0], y: this.at[1], t: 0, out: true });
  }
  /** Keyboard focus has no place: the change runs over the control from its start. */
  private sweep(): void {
    this.start();
    this.rings.push({ x: -10, y: this.h / 2, t: 0, out: true });
  }

  private start(): void {
    // Too narrow for characters beside the label: the plain states are enough there.
    if (calm() || (this.el as HTMLButtonElement).disabled || (this.kind !== 'settle' && this.el.offsetWidth < 96)) return;
    if (!this.canvas.isConnected) {
      this.measure();
      this.el.prepend(this.canvas);
      this.el.classList.add('fx-on');
      this.begun = performance.now();
    }
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
  }

  private measure(): void {
    const st = getComputedStyle(this.el);
    const root = getComputedStyle(document.documentElement);
    const v = (n: string) => root.getPropertyValue(n).trim();
    const main = this.el.classList.contains('btn-main');
    this.col = { main: main ? v('--accent') : v('--edge'), ground: v('--deep'), text: st.color, edge: v('--strong'), lit: main ? v('--accent-lit') : v('--accent') };
    const box = this.el.getBoundingClientRect();
    this.w = Math.round(box.width);
    this.h = Math.round(box.height);
    const k = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = this.w * k;
    this.canvas.height = this.h * k;
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.g.scale(k, k);
    // Labels are kept free, with a little air.
    const keep = [...this.el.children].filter((c) => c !== this.canvas).map((c) => {
      const range = document.createRange();
      range.selectNodeContents(c);
      const r = c.tagName.toLowerCase() === 'svg' ? c.getBoundingClientRect() : range.getBoundingClientRect();
      return [r.left - box.left - 5, r.top - box.top + 1, r.right - box.left + 5, r.bottom - box.top - 1];
    });
    const cols = Math.ceil(this.w / CW);
    const rows = Math.ceil(this.h / CH);
    const sx = this.w / cols;
    const sy = this.h / rows;
    const around = 2 * cols;
    const word = this.kind === 'eat' ? this.chars : `${this.chars} `;
    const times = Math.max(1, Math.round(around / word.length));
    this.train = Array.from({ length: around }, (_, p) => word[Math.floor(((p * times) / around) % 1 * word.length)] ?? ' ').join('');
    if (word.length > around) this.train = word.slice(0, around);
    this.cells = [];
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const x = i * sx;
        const y = j * sy;
        const safe = keep.some((k) => x + sx > k[0] && x < k[2] && y + sy > k[1] && y < k[3]);
        const n = j * cols + i;
        this.cells.push({ x, y, ch: this.chars[n % this.chars.length], e: 0, safe, r: Math.abs(Math.sin(n * 127.1) * 43758.5) % 1 });
      }
  }

  private tick = (now: number): void => {
    this.raf = 0;
    const dt = Math.min(0.04, (now - this.last) / 1000);
    this.last = now;
    const { g, w, h } = this;
    const busy = this.el.getAttribute('aria-busy') === 'true';
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < 0.7);
    const sx = w / Math.ceil(w / CW);
    const sy = h / Math.ceil(h / CH);
    g.clearRect(0, 0, w, h);
    g.font = `600 ${CH - 2}px "${FACE[theme()]}", monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let live = this.near || busy || this.rings.length > 0;
    const t = now / 1000;
    const step = Math.floor(t * 16);
    for (const c of this.cells) {
      const cx = c.x + sx / 2;
      const cy = c.y + sy / 2;
      let goal = 0;
      if (this.near) {
        const d = Math.hypot(cx - this.at[0], (cy - this.at[1]) * 1.15);
        goal = Math.max(goal, 1 - d / (this.kind === 'eat' ? 58 : 70) + (c.r - 0.5) * 0.35);
        // The rim opens outwards from the pointer.
        if (this.kind === 'eat' && this.rim(c, sx, sy) !== -1 && d < (now - this.begun) * 0.9) goal = 1;
      }
      for (const r of this.rings) goal = Math.max(goal, 1 - Math.abs(Math.hypot(cx - r.x, cy - r.y) - r.t * 620) / 34);
      if (busy) goal = Math.max(goal, 1 - Math.abs(((t * 0.55) % 1.3) * w - cx) / 50 + (c.r - 0.5) * 0.4);
      goal = Math.min(1, Math.max(0, goal));
      c.e += (goal - c.e) * (1 - Math.exp(-dt * (goal > c.e ? 22 : 6)));
      if (c.e > 0.02) live = true;
      else c.e = 0;
      if (this.kind === 'eat') this.eat(c, sx, sy, step);
      else if (this.kind === 'scatter') this.scatter(c, sx, sy, t);
      else if (this.kind === 'settle') this.settle(c, cx, step, now);
      else this.flip(c, cx, cy, step);
    }
    if (live || (this.kind === 'settle' && now - this.begun < 420)) this.raf = requestAnimationFrame(this.tick);
    else {
      this.canvas.remove();
      this.el.classList.remove('fx-on');
      this.g.setTransform(1, 0, 0, 1, 0, 0);
    }
  };

  /** Where in the running text a cell of the outline is: the top line, then the bottom line, as text
      wraps. The sides between them are -2, everything inside is -1. */
  private rim(c: Cell, sx: number, sy: number): number {
    const i = Math.round(c.x / sx);
    const j = Math.round(c.y / sy);
    const cols = Math.round(this.w / sx);
    return j === 0 ? i : j === Math.round(this.h / sy) - 1 ? cols + i : i === 0 || i === cols - 1 ? -2 : -1;
  }

  private eat(c: Cell, sx: number, sy: number, step: number): void {
    const { g, col } = this;
    if (c.safe || c.e < 0.06) {
      g.fillStyle = col.main;
      g.fillRect(c.x - 0.3, c.y - 0.3, sx + 0.6, sy + 0.6);
      return;
    }
    // The cell shrinks to nothing, leaving the character it was made of.
    const s = Math.max(0, 1 - c.e * 1.9);
    g.fillStyle = col.ground;
    g.fillRect(c.x - 0.3, c.y - 0.3, sx + 0.6, sy + 0.6);
    g.fillStyle = col.main;
    if (s > 0) g.fillRect(c.x + (sx * (1 - s)) / 2, c.y + (sy * (1 - s)) / 2, sx * s, sy * s);
    else {
      const p = this.rim(c, sx, sy);
      const n = this.train.length;
      g.fillStyle = c.e > 0.7 ? col.lit : col.main;
      g.fillText(p >= 0 ? this.train[(p + Math.floor(step * 0.6)) % n] : c.ch, c.x + sx / 2, c.y + sy / 2 + 0.5);
    }
  }

  private scatter(c: Cell, sx: number, sy: number, t: number): void {
    const { g, col, h } = this;
    const p = this.rim(c, sx, sy);
    const rim = p !== -1;
    if (!rim && (c.safe || c.e < 0.25)) return;
    let x = c.x + sx / 2;
    let y = c.y + sy / 2;
    if (rim) {
      // The text runs along the outline: this cell shows the character that has got this far.
      const n = this.train.length;
      g.fillStyle = c.e > 0.4 ? col.lit : col.edge;
      g.globalAlpha = 0.45 + 0.55 * c.e;
      const ch = p < 0 ? '|' : this.train[(p + Math.floor(t * 9)) % n];
      const dx = x - this.at[0];
      const dy = y - this.at[1];
      const d = Math.hypot(dx, dy) || 1;
      const push = this.near ? Math.max(0, 1 - d / 34) * 7 : 0;
      x += (dx / d) * push;
      y += (dy / d) * push;
      if (y < 5) y = 5;
      if (y > h - 5) y = h - 5;
      g.fillText(ch, x, y);
    } else {
      g.globalAlpha = (c.e - 0.25) * 0.75;
      g.fillStyle = col.main;
      g.fillText(c.ch, x, y);
    }
    g.globalAlpha = 1;
  }

  private settle(c: Cell, cx: number, step: number, now: number): void {
    const { g, col, h } = this;
    if (c.y + CH * 1.5 < h) return;
    const k = Math.min(1, (now - this.begun) / 400);
    const settled = c.r < k * 1.1;
    g.fillStyle = settled ? col.lit : col.edge;
    g.globalAlpha = this.near ? 1 : Math.min(1, c.e * 3);
    if (settled) g.fillRect(c.x, h - 2, CW + 1, 2);
    else g.fillText(this.chars[(step + Math.floor(c.r * 31)) % this.chars.length], cx, h - 7);
    g.globalAlpha = 1;
  }

  private flip(c: Cell, cx: number, cy: number, step: number): void {
    if (c.safe || c.e < 0.15) return;
    const { g, col } = this;
    g.globalAlpha = c.e * 0.85;
    g.fillStyle = col.lit;
    g.fillText((step + Math.floor(c.r * 9)) % 2 ? '1' : '0', cx, cy);
    g.globalAlpha = 1;
  }
}

/** The characters a control is made of: what it leads to, or what it stands for. */
const material = (el: HTMLElement): string => (el.dataset.chars || (el as HTMLAnchorElement).pathname || el.textContent || '').replace(/\s+/g, '') || '01';

export function mountSurfaces(root: ParentNode = document): void {
  for (const el of $$('.btn', root)) if (!el.dataset.fx) (el.dataset.fx = el.classList.contains('btn-main') ? 'eat' : 'scatter'), new Surface(el, el.dataset.fx, material(el));
  for (const el of $$('.tab, [role="tab"]', root)) if (!el.dataset.fx) (el.dataset.fx = 'settle'), new Surface(el, 'settle', '01<>/{}[]=+-*');
  for (const el of $$('.design button', root)) if (!el.dataset.fx) (el.dataset.fx = 'flip'), new Surface(el, 'flip', '01');
}
