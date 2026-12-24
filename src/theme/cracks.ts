// The cracks before the break: lines along the fracture, drawn over the page, and the characters that
// each hit knocks out of it.
import type { Theme } from '../ui/env';
import { around, grow, rng, type Fracture, type Growth, type Pt } from './fracture';

interface Hit {
  at: Pt;
  begun: number;
  reach: number;
  growth: Growth[];
  /** The first splits: from where it was struck to the joints around it. */
  rays: Pt[];
}
interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  born: number;
  ch: string;
  size: number;
  hot: boolean;
}

const GROW_MS = 380;
export const CHARS: Record<Theme, string> = { source: 'func{}()[]=:=<-&&!=nil:;//"*+>', binary: '0123456789abcdef4889e5c3ff00eb74' };

export class Cracks {
  readonly canvas = document.createElement('canvas');
  private g: CanvasRenderingContext2D;
  private hits: Hit[] = [];
  private bits: Bit[] = [];
  private frame = 0;
  private healing = 0;
  private done: (() => void) | null = null;

  constructor(private f: Fracture, private theme: Theme, private accent: string, private still = false) {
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

  hit(at: Pt, reach: number, seed: number, keep: number): void {
    const now = performance.now();
    this.hits.push({ at, begun: this.still ? now - GROW_MS : now, reach, growth: grow(this.f, at, reach, seed, keep), rays: around(this.f, at).map((i) => this.f.nodes[i]) });
    const r = rng(seed ^ 0x51ed);
    if (!this.still)
      for (let i = 0; i < 34; i++) {
        const a = r() * Math.PI * 2;
        const v = 60 + r() * r() * 520;
        this.bits.push({ x: at[0] + Math.cos(a) * 8, y: at[1] + Math.sin(a) * 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 190, a: 0, va: (r() - 0.5) * 9, born: now, ch: CHARS[this.theme][Math.floor(r() * 30)], size: 10 + r() * 9, hot: r() < 0.3 });
      }
    this.run();
  }

  /** Every crack closes again; resolves when none is left. */
  heal(): Promise<void> {
    if (this.still) return Promise.resolve();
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
    const heal = this.healing ? Math.min(1, (now - this.healing) / 420) : 0;
    const drawn = new Map<number, { to: number; from: number; w: number }>();
    for (const h of this.hits) {
      const t = Math.min(1, (now - h.begun) / GROW_MS);
      if (t < 1) busy = true;
      const front = h.reach * (1 - (1 - t) ** 3) * (1 - heal);
      for (const c of h.growth) {
        const to = Math.min(1, (front - c.start) / c.length);
        if (to <= 0) continue;
        const w = 0.55 + 1.5 * (1 - c.start / h.reach) ** 2;
        const old = drawn.get(c.edge);
        if (!old || to > old.to || (to === old.to && w > old.w)) drawn.set(c.edge, { to, from: c.from, w: Math.max(w, old?.w ?? 0) });
      }
    }
    // Every piece now stands at its own small angle, and takes the light a little differently.
    for (const [i, p] of f.shards.entries()) {
      let k = 0;
      for (const h of this.hits) {
        const t = Math.min(1, (now - h.begun) / GROW_MS);
        k = Math.max(k, 1 - Math.hypot(p.center[0] - h.at[0], p.center[1] - h.at[1]) / (h.reach * (1 - (1 - t) ** 3) * 0.95));
      }
      if (k <= 0 || heal) continue;
      const tilt = Math.sin(i * 12.9898) * 43758.5453;
      const v = tilt - Math.floor(tilt);
      const a = v * Math.PI * 2;
      const [dx, dy] = [Math.cos(a) * 130, Math.sin(a) * 130];
      const lit = g.createLinearGradient(p.center[0] - dx, p.center[1] - dy, p.center[0] + dx, p.center[1] + dy);
      const s = Math.min(1, k * 2.2);
      lit.addColorStop(0, v > 0.45 ? `rgba(255,248,236,${0.13 * s * v})` : `rgba(0,0,0,${0.42 * s})`);
      lit.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = lit;
      g.beginPath();
      p.outline.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.fill();
    }
    // The dark gap first, then the light its edge catches: a crack in glass, not a line on it.
    for (const [dx, dy, color, k] of [
      [1, 1.2, 'rgba(0,0,0,.9)', 2],
      [0, 0, this.theme === 'source' ? 'rgba(255,248,236,.95)' : 'rgba(230,241,255,.97)', 0.62],
      [-1.8, -1.4, this.theme === 'source' ? 'rgba(255,214,190,.2)' : 'rgba(150,190,240,.24)', 1.1],
    ] as const) {
      g.strokeStyle = color;
      g.lineJoin = 'miter';
      for (const [i, d] of drawn) {
        const e = f.edges[i];
        const line = e.a === d.from ? e.line : [...e.line].reverse();
        const last = d.to * (line.length - 1);
        g.lineWidth = Math.max(0.5, d.w * k);
        // An edge is as bright as it faces the light.
        const [p0, p1] = [f.nodes[e.a], f.nodes[e.b]];
        const face = Math.abs(((p1[1] - p0[1]) * -0.59 + (p1[0] - p0[0]) * 0.81) / (e.length || 1));
        g.globalAlpha = dx > 0 ? 1 : 0.28 + 0.72 * face * face;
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
      g.globalAlpha = 1;
      for (const h of this.hits) {
        const t = Math.min(1, (now - h.begun) / 90) * (1 - heal);
        g.lineWidth = 2 * k;
        for (const r of h.rays) {
          g.beginPath();
          g.moveTo(h.at[0] + dx, h.at[1] + dy);
          g.lineTo(h.at[0] + (r[0] - h.at[0]) * t + dx, h.at[1] + (r[1] - h.at[1]) * t + dy);
          g.stroke();
        }
      }
    }
    if (!this.healing) for (const h of this.hits) this.crush(h);

    this.bits = this.bits.filter((p) => now - p.born < 1500);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const p of this.bits) {
      const t = (now - p.born) / 1000;
      const y = p.y + p.vy * t + 1300 * t * t;
      g.save();
      g.globalAlpha = Math.max(0, 1 - Math.max(0, t - 0.9) * 1.7);
      g.translate(p.x + p.vx * t, y);
      g.rotate(p.va * t);
      g.font = `700 ${p.size}px "${this.theme === 'source' ? 'PF Source' : 'PF Binary'}", monospace`;
      g.fillStyle = p.hot ? this.accent : '#f4ede2';
      g.fillText(p.ch, 0, 0);
      g.restore();
    }
    if (heal >= 1) {
      this.done?.();
      return;
    }
    if (busy || this.bits.length || heal) this.run();
  };

  /** Where it was struck, the glass is crushed white. */
  private crush(h: Hit): void {
    const { g } = this;
    const r = rng(Math.round(h.at[0] * 31 + h.at[1]));
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + r() * 0.3;
      const len = 5 + r() * r() * 34;
      g.strokeStyle = `rgba(255,250,240,${0.25 + r() * 0.6})`;
      g.lineWidth = 0.5 + r() * 1.1;
      g.beginPath();
      g.moveTo(h.at[0] + Math.cos(a) * 1.5, h.at[1] + Math.sin(a) * 1.5);
      g.lineTo(h.at[0] + Math.cos(a) * len, h.at[1] + Math.sin(a) * len);
      g.stroke();
    }
  }
}
