// The cracks before the break: lines along the fracture, drawn over the page, and the grains that
// spall off with each hit, which are the characters of the four beds.
import { BEDS, BED_COLORS, type ThemeName } from '../../lib/beds';
import { grow, rng, type Fracture, type Growth, type Pt } from '../fracture';

interface Hit {
  at: Pt;
  begun: number;
  reach: number;
  growth: Growth[];
}
interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  char: string;
  color: string;
  size: number;
}

const GROW_MS = 420;

export class Cracks {
  readonly canvas = document.createElement('canvas');
  private g: CanvasRenderingContext2D;
  private hits: Hit[] = [];
  private grains: Grain[] = [];
  private frame = 0;
  private healing = 0;
  private done: (() => void) | null = null;

  constructor(private f: Fracture, private theme: ThemeName) {
    const s = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = f.w * s;
    this.canvas.height = f.h * s;
    this.canvas.className = 'fx-layer';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.setAttribute('data-no-snapshot', '');
    this.g = this.canvas.getContext('2d')!;
    this.g.scale(s, s);
    document.body.append(this.canvas);
  }

  hit(at: Pt, reach: number, seed: number, keep: number, open = false): void {
    const now = performance.now();
    // An open crack is there at once and throws no grains: the state right after a repair.
    this.hits.push({ at, begun: open ? now - GROW_MS : now, reach, growth: grow(this.f, at, reach, seed, keep) });
    if (open) return;
    const r = rng(seed ^ 0x51ed);
    for (let i = 0; i < 26; i++) {
      const bed = Math.floor(r() * 4);
      const a = r() * Math.PI * 2;
      const v = 60 + r() * 260;
      this.grains.push({
        x: at[0] + Math.cos(a) * 10,
        y: at[1] + Math.sin(a) * 10,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 160,
        born: now,
        char: BEDS[bed].chars[Math.floor(r() * 4)],
        color: BED_COLORS[this.theme][bed],
        size: 13 + r() * 12,
      });
    }
    this.run();
  }

  /** Every crack closes again; resolves when none is left. */
  heal(): Promise<void> {
    this.healing = performance.now();
    this.run();
    return new Promise((r) => (this.done = r));
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.canvas.remove();
  }

  private run(): void {
    if (!this.frame) this.frame = requestAnimationFrame(this.draw);
  }

  private draw = (now: number): void => {
    this.frame = 0;
    const { g, f } = this;
    g.clearRect(0, 0, f.w, f.h);
    let busy = false;
    const heal = this.healing ? Math.min(1, (now - this.healing) / 600) : 0;
    const drawn = new Map<number, { to: number; from: number; w: number }>();
    for (const h of this.hits) {
      const t = Math.min(1, (now - h.begun) / GROW_MS);
      if (t < 1) busy = true;
      const front = h.reach * (1 - (1 - t) ** 3) * (1 - heal);
      for (const c of h.growth) {
        const to = Math.min(1, (front - c.start) / c.length);
        if (to <= 0) continue;
        const w = 0.7 + 2.6 * (1 - c.start / h.reach) ** 2;
        const old = drawn.get(c.edge);
        if (!old || to > old.to || (to === old.to && w > old.w)) drawn.set(c.edge, { to, from: c.from, w: Math.max(w, old?.w ?? 0) });
      }
    }
    const dark = this.theme === 'surface';
    // Light first, offset towards the light, then the gap itself: the crack reads as a step.
    for (const [dx, dy, color, k] of [
      [-1.1, -1.2, dark ? 'rgba(255,255,255,.9)' : 'rgba(255,240,255,.55)', 0.8],
      [0.9, 1.1, dark ? 'rgba(18,40,38,.28)' : 'rgba(0,0,0,.7)', 1.5],
      [0, 0, dark ? '#0f2422' : '#07030f', 1],
    ] as const) {
      g.strokeStyle = color;
      g.lineJoin = 'miter';
      for (const [i, d] of drawn) {
        const e = f.edges[i];
        const line = e.a === d.from ? e.line : [...e.line].reverse();
        const last = d.to * (line.length - 1);
        g.lineWidth = Math.max(0.6, d.w * k);
        g.beginPath();
        g.moveTo(line[0][0] + dx, line[0][1] + dy);
        for (let j = 1; j <= Math.ceil(last); j++) {
          const p = line[j - 1];
          const q = line[j];
          const s = Math.min(1, last - (j - 1));
          g.lineTo(p[0] + (q[0] - p[0]) * s + dx, p[1] + (q[1] - p[1]) * s + dy);
        }
        g.stroke();
      }
    }
    if (!this.healing) for (const h of this.hits) this.crush(h);

    this.grains = this.grains.filter((p) => now - p.born < 1100);
    for (const p of this.grains) {
      const t = (now - p.born) / 1000;
      g.globalAlpha = Math.max(0, 1 - Math.max(0, t - 0.6) * 2);
      g.font = `700 ${p.size}px "Martian Mono", monospace`;
      g.lineWidth = 3;
      g.strokeStyle = dark ? '#0f2422' : '#07030f';
      g.fillStyle = p.color;
      g.strokeText(p.char, p.x + p.vx * t, p.y + p.vy * t + 700 * t * t);
      g.fillText(p.char, p.x + p.vx * t, p.y + p.vy * t + 700 * t * t);
    }
    g.globalAlpha = 1;
    if (heal >= 1) {
      this.done?.();
      return;
    }
    if (busy || this.grains.length || heal) this.run();
  };

  /** The struck point itself: a small bruise of short splinters. */
  private crush(h: Hit): void {
    const { g } = this;
    const r = rng(Math.round(h.at[0] * 31 + h.at[1]));
    g.fillStyle = this.theme === 'surface' ? '#0f2422' : '#07030f';
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + r();
      const len = 7 + r() * 22;
      g.beginPath();
      g.moveTo(h.at[0] + Math.cos(a + 0.5) * 3, h.at[1] + Math.sin(a + 0.5) * 3);
      g.lineTo(h.at[0] + Math.cos(a) * len, h.at[1] + Math.sin(a) * len);
      g.lineTo(h.at[0] + Math.cos(a - 0.5) * 3, h.at[1] + Math.sin(a - 0.5) * 3);
      g.fill();
    }
  }
}
