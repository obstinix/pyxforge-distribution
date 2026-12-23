// The one hover, focus and press effect: mineral growing out from the point of contact in
// tendrils, cell by cell, its front still loose characters. Elements with data-grain get it. The
// label sits above and its colour is chosen to read on both the resting and the grown fill.
import { BEDS } from '../lib/beds';
import { noise } from './ascii';
import { calm } from './theme';

const CELL = 7;

class Grain {
  private canvas: HTMLCanvasElement | null = null;
  private g!: CanvasRenderingContext2D;
  private field = new Float32Array(0);
  private cols = 0;
  private rows = 0;
  private far = 1;
  private at = 0;
  private to = 0;
  private frame = 0;
  private last = 0;
  private fill = '';
  private mark = '';

  constructor(private el: HTMLElement) {
    const inside = (e: PointerEvent): [number, number] => {
      const r = el.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    el.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && this.go(1, inside(e)));
    el.addEventListener('pointerleave', (e) => this.go(el.matches(':focus-visible') ? 1 : 0, inside(e)));
    el.addEventListener('pointerdown', (e) => e.pointerType !== 'mouse' && this.go(1, inside(e)));
    el.addEventListener('pointerup', (e) => e.pointerType !== 'mouse' && this.go(0, inside(e)));
    el.addEventListener('pointercancel', (e) => this.go(0, inside(e)));
    el.addEventListener('focus', () => el.matches(':focus-visible') && this.go(1, [0, el.offsetHeight / 2]));
    el.addEventListener('blur', () => this.go(el.matches(':hover') ? 1 : 0, [0, el.offsetHeight / 2]));
  }

  private go(to: 0 | 1, from: [number, number]): void {
    if (calm() || (to === 0 && !this.canvas)) return; // reduced motion: the CSS states do it
    if (this.to === to && this.canvas) return;
    this.to = to;
    const w = this.el.offsetWidth;
    const h = this.el.offsetHeight;
    if (!this.canvas) {
      const c = document.createElement('canvas');
      c.className = 'grain';
      c.setAttribute('aria-hidden', 'true');
      c.setAttribute('data-no-snapshot', '');
      const s = Math.min(2, devicePixelRatio || 1);
      c.width = w * s;
      c.height = h * s;
      this.g = c.getContext('2d')!;
      this.g.scale(s, s);
      this.el.prepend(c);
      this.canvas = c;
      this.at = 0;
      const css = getComputedStyle(this.el);
      this.fill = css.getPropertyValue('--grain').trim();
      this.mark = css.getPropertyValue('--grain-mark').trim() || this.fill;
    }
    if (this.at <= 0 || this.at >= 1) this.seed(w, h, from);
    if (!this.frame) {
      this.last = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    }
  }

  /** Arrival time of the growth at each cell: distance, bent into tendrils along the bedding. */
  private seed(w: number, h: number, [px, py]: [number, number]): void {
    this.cols = Math.ceil(w / CELL);
    this.rows = Math.ceil(h / CELL);
    this.field = new Float32Array(this.cols * this.rows);
    const off = Math.random() * 90;
    this.far = 0;
    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < this.cols; x++) {
        const dx = (x + 0.5) * CELL - px;
        const dy = ((y + 0.5) * CELL - py) * 1.7;
        const d = Math.hypot(dx, dy);
        const vein = Math.abs(noise(Math.atan2(dy, dx) * 3.2 + off, d * 0.012) - 0.5) * 2;
        const t = d * (0.55 + 0.75 * vein) + noise(x * 0.55 + off, y * 0.8) * 34;
        this.field[y * this.cols + x] = t;
        this.far = Math.max(this.far, t);
      }
  }

  private tick = (now: number): void => {
    this.frame = 0;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const speed = 1 / Math.min(0.62, 0.26 + this.far / 1400);
    this.at = Math.max(0, Math.min(1, this.at + (this.to ? dt : -dt) * speed));
    const { g } = this;
    const c = this.canvas!;
    g.clearRect(0, 0, c.width, c.height);
    const band = 26;
    const front = this.at * (this.far + band);
    g.font = `700 ${CELL + 3}px "Martian Mono", monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < this.cols; x++) {
        const over = front - this.field[y * this.cols + x];
        if (over <= 0) continue;
        if (over > band || this.at >= 1) {
          g.fillStyle = this.fill;
          g.fillRect(x * CELL, y * CELL, CELL + 0.3, CELL + 0.3);
        } else {
          const b = (x * 7 + y * 13) % 4;
          g.fillStyle = this.mark;
          g.fillText(BEDS[b].chars[(x + y * 3) % 4], (x + 0.5) * CELL, (y + 0.5) * CELL);
        }
      }
    if (this.at <= 0 && !this.to) {
      c.remove();
      this.canvas = null;
    } else if (!(this.at >= 1 && this.to)) this.frame = requestAnimationFrame(this.tick);
  };
}

export function initGrain(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-grain]').forEach((el) => {
    if (el.dataset.grain === 'on') return;
    el.dataset.grain = 'on';
    new Grain(el);
  });
}
