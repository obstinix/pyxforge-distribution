// The character renderer: a grid of cells, each with a tone and a bed. Where the tone is full the
// cell is solid colour with a faint mark, where it thins the colour goes and only the mark is
// left, then nothing: rock, weathering, open ground. The pointer wears the rock away and it grows
// back. Two painters use it: beds (the hero) and shapes (words drawn in characters).
import { BEDS, BED_COLORS, type ThemeName } from '../lib/beds';
import { glyphAtlas } from './atlas';
import { calm, themeNow } from './theme';
import type { Capturable } from './shatter/snapshot';

export interface Cell {
  /** 0 = empty, 1 = solid. */
  tone: number;
  bed: number;
}
export type Sampler = (u: number, v: number, x: number, y: number, out: Cell) => void;

/** Cheap smooth noise in 0–1. */
export function noise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const f = (t: number) => t * t * (3 - 2 * t);
  const h = (a: number, b: number) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const u = f(x - xi);
  const v = f(y - yi);
  const top = h(xi, yi) * (1 - u) + h(xi + 1, yi) * u;
  const low = h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u;
  return top * (1 - v) + low * v;
}

// Bedrock's cells are crystals: solid tones deep enough for white type to stay readable on them.
const DEEP: readonly (readonly string[])[] = [
  ['#6b3f00', '#8a5200', '#5a2f12', '#7d4a08'],
  ['#005c5e', '#00706c', '#0a4a5e', '#006a58'],
  ['#8d1258', '#a3185f', '#6d1160', '#97204a'],
  ['#3a2fb0', '#4a38c4', '#2c2a8c', '#5a2fb4'],
];

export interface AsciiOptions {
  cell: [number, number];
  sampler: Sampler;
  /** Marks only, no solid cells. */
  marks?: boolean;
  /** Rock drifts sideways at this many cells a second. */
  drift?: number;
}

export async function ascii(canvas: HTMLCanvasElement, o: AsciiOptions): Promise<{ redraw(): void }> {
  const g = canvas.getContext('2d')!;
  const [cw, ch] = o.cell;
  let ratio = 1;
  let cols = 0;
  let rows = 0;
  let worn = new Float32Array(0);
  let tinted: Partial<Record<ThemeName, HTMLCanvasElement>> = {};
  let ink: Partial<Record<ThemeName, HTMLCanvasElement>> = {};
  let atlas: HTMLCanvasElement;
  let seen = false;
  let frame = 0;
  let last = 0;
  let time = 0;
  const pointer = { x: -1e4, y: -1e4, on: false };

  // One copy of the atlas in the bed colours, one in the ink that marks solid cells.
  const tint = (t: ThemeName) => {
    if (!tinted[t]) {
      const make = (paint: (g: CanvasRenderingContext2D) => void) => {
        const c = document.createElement('canvas');
        c.width = atlas.width;
        c.height = atlas.height;
        const q = c.getContext('2d')!;
        q.drawImage(atlas, 0, 0);
        q.globalCompositeOperation = 'source-in';
        paint(q);
        return c;
      };
      const row = atlas.height / BEDS.length;
      tinted[t] = make((q) =>
        BED_COLORS[t].forEach((c, i) => {
          // On light ground the open marks are printed in ink-dark versions of their colour.
          q.fillStyle = t === 'surface' ? ['#a88a00', '#17805a', '#d63a18', '#5b44c9'][i] : c;
          q.fillRect(0, i * row, atlas.width, row);
        }),
      );
      ink[t] = make((q) => {
        q.fillStyle = t === 'surface' ? 'rgba(15,36,34,.3)' : 'rgba(255,255,255,.26)';
        q.fillRect(0, 0, atlas.width, atlas.height);
      });
    }
  };

  const out: Cell = { tone: 0, bed: 0 };
  const paint = (theme: ThemeName) => {
    tint(theme);
    const deep = theme === 'bedrock';
    const cwp = atlas.width / 4;
    const chp = atlas.height / 4;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, cols * cw, rows * ch);
    const shift = time * (o.drift ?? 0);
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        o.sampler((x + 0.5) / cols, (y + 0.5) / rows, x, y, out);
        const tone = out.tone - worn[y * cols + x];
        if (tone <= 0.04) continue;
        const b = out.bed;
        // Surface marks lie in rows and drift with the bed; Bedrock marks belong to their crystal.
        const gx = deep ? Math.floor((x + y * 0.6 + noise(x * 0.11, y * 0.13 + b * 9) * 9) / 7) : 0;
        const gy = deep ? Math.floor((y - x * 0.25 + noise(x * 0.09 + 40, y * 0.12) * 7) / 5) : 0;
        const n = deep ? Math.abs(Math.sin(gx * 12.9 + gy * 78.2 + b * 3)) : noise((x + shift * (b % 2 ? -1 : 1)) * 0.9 + b * 17, y * 1.7);
        const pick = Math.min(3, Math.floor(n * 4));
        if (tone > 0.5 && !o.marks) {
          if (deep) {
            // Crystals dim and brighten as the light turns with time and the pointer.
            const e = Math.sin(n * 6.28 + time * 0.35 + (pointer.on ? pointer.x * 0.006 : 0));
            g.fillStyle = DEEP[b][pick];
            g.globalAlpha = 0.72 + 0.28 * e * e;
          } else g.fillStyle = BED_COLORS.surface[b];
          g.fillRect(x * cw, y * ch, cw + 0.4, ch + 0.4);
          g.globalAlpha = 1;
          g.drawImage(ink[theme]!, pick * cwp, b * chp, cwp, chp, x * cw, y * ch, cw, ch);
        } else {
          g.globalAlpha = Math.min(1, 0.35 + tone * 1.5);
          g.drawImage(tinted[theme]!, pick * cwp, b * chp, cwp, chp, x * cw, y * ch, cw, ch);
          g.globalAlpha = 1;
        }
      }
  };

  const wear = (dt: number) => {
    let left = false;
    const heal = Math.exp(-dt * 1.5);
    for (let i = 0; i < worn.length; i++) {
      worn[i] *= heal;
      if (worn[i] > 0.02) left = true;
      else worn[i] = 0;
    }
    if (pointer.on) {
      const R = 74;
      const x0 = Math.max(0, Math.floor((pointer.x - R * 1.7) / cw));
      const x1 = Math.min(cols - 1, Math.ceil((pointer.x + R * 1.7) / cw));
      const y0 = Math.max(0, Math.floor((pointer.y - R) / ch));
      const y1 = Math.min(rows - 1, Math.ceil((pointer.y + R) / ch));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const d = Math.hypot(((x + 0.5) * cw - pointer.x) / 1.7, (y + 0.5) * ch - pointer.y) / R;
          const k = (1 - d) * 1.5 + (noise(x * 0.5, y * 0.8 + time) - 0.5) * 0.9;
          const i = y * cols + x;
          if (d < 1 && k > worn[i]) worn[i] += (Math.min(1, k) - worn[i]) * Math.min(1, dt * 12);
        }
      left = true;
    }
    return left;
  };

  const tick = (now: number) => {
    frame = 0;
    if (now - last < 38) return wake(); // about 24 pictures a second is enough for rock
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!calm()) time += dt;
    const left = wear(dt);
    paint(themeNow());
    if (!calm() || left) wake();
  };
  const wake = () => {
    if (!frame && seen && !document.hidden) frame = requestAnimationFrame(tick);
  };

  const size = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    cols = Math.ceil(w / cw);
    rows = Math.ceil(h / ch);
    worn = new Float32Array(cols * rows);
    paint(themeNow());
  };

  atlas = await glyphAtlas(Math.round(cw * 2), Math.round(ch * 2), Math.round(Math.min(cw * 1.75, ch * 1.3)));
  size();
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    wake();
  }).observe(canvas);
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('themechange', () => paint(themeNow()));
  const host = canvas.parentElement!;
  host.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
    pointer.on = true;
    wake();
  });
  const off = () => (pointer.on = false);
  host.addEventListener('pointerleave', off);
  host.addEventListener('pointercancel', off);
  (canvas as Capturable).capture = (t) => {
    paint(t);
    const url = canvas.toDataURL();
    paint(themeNow());
    return url;
  };
  canvas.dataset.ready = '';
  return { redraw: () => paint(themeNow()) };
}

/** The hero's four beds: solid at the left, weathering into loose marks towards the right. */
export function bedsSampler(bands: () => readonly number[], edge: () => number): Sampler {
  return (u, v, x, y, out) => {
    const b = bands();
    const wobble = (noise(u * 5 + 3, 1) - 0.5) * 0.05 * Math.min(1, Math.max(0, (u - 0.45) * 4));
    let k = 0;
    while (k < 3 && v + wobble > b[k]) k++;
    out.bed = k;
    const end = edge() + [0.05, -0.03, 0.03, -0.06][k];
    const rough = (noise(x * 0.16 + k * 31, y * 0.45) - 0.5) * 0.24 + (noise(x * 0.7, y * 1.1 + k) - 0.5) * 0.13;
    out.tone = 0.5 + (end - u + rough) * 3.4;
  };
}

/** Words drawn in characters, in beds from top to bottom of the letters. */
export function wordSampler(text: string, family: string, weight: number, stretch: string, cell: [number, number], size: () => [number, number]): Sampler {
  let map: Float32Array | null = null;
  let w = 0;
  let h = 0;
  const build = () => {
    const [pw, ph] = size();
    w = Math.ceil(pw / cell[0]);
    h = Math.ceil(ph / cell[1]);
    const c = document.createElement('canvas');
    const k = 4;
    c.width = w * k;
    c.height = h * k;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    // Draw at the real proportions, then squeeze to the grid.
    g.setTransform(c.width / pw, 0, 0, c.height / ph, 0, 0);
    const set = (px: number) => {
      g.font = `${weight} ${px}px ${family}`;
      if ('fontStretch' in g) (g as unknown as { fontStretch: string }).fontStretch = stretch;
    };
    // Each line gets an equal share of the height and is set as large as that allows.
    const lines = text.split('\n');
    const share = ph / lines.length;
    set(100);
    const px = Math.min(...lines.map((l) => {
      const m = g.measureText(l);
      return Math.min((pw * 0.985) / (m.width / 100), (share * 0.94) / ((m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 100));
    }));
    set(px);
    lines.forEach((l, i) => {
      const q = g.measureText(l);
      g.fillText(l, lines.length > 1 ? 0 : (pw - q.width) / 2, share * i + (share + q.actualBoundingBoxAscent - q.actualBoundingBoxDescent) / 2);
    });
    const d = g.getImageData(0, 0, c.width, c.height).data;
    map = new Float32Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) s += d[((y * k + j) * c.width + x * k + i) * 4 + 3];
        map[y * w + x] = s / (k * k * 255);
      }
  };
  let seenW = 0;
  return (_u, v, x, y, out) => {
    const [pw] = size();
    if (pw !== seenW) {
      seenW = pw;
      build();
    }
    out.bed = Math.min(3, Math.floor(v * 4 + (noise(x * 0.06, 7) - 0.5) * 0.7 + 0));
    if (out.bed < 0) out.bed = 0;
    out.tone = x < w && y < h ? map![y * w + x] * 1.05 : 0;
  };
}
