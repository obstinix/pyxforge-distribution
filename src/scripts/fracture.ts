// The screen-break: how the site changes its theme. The glass cracks from where it was hit, breaks
// into pieces cut from the old theme, and the pieces fall away (with Terminal Gravity's gravity) off
// a page that is already wearing the next theme: from the site's own palette through PyxForge's four
// house themes, in the app's menu order, and back (src/lib/themes.ts).
//
// Triggers:
//   - the debug breakpoint: arriving at the home page's Debug chapter, where the debugger stops
//     at 0x7C00, breaks the glass from that address, once per visit;
//   - the B key, anywhere on the site;
//   - the hammer: carry it off the anvil in the 3D and let go (forge:hammer from particles.ts).
// A note says which theme the page is wearing now and offers the way back.
//
// Reduced motion: no cracks and no pieces; the page cross-fades to the next theme.
import { applyTheme, currentTheme, nextTheme } from './theme';
import { themeName } from '../lib/themes';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const SEEN = 'pyx-breakpoint-broke';

export function mountFracture() {
  let breaking = false;
  let undo: string | null = null;
  const note = document.querySelector<HTMLElement>('[data-theme-note]');
  const say = (id: string) => {
    if (!note) return;
    note.querySelector('[data-note-theme]')!.textContent = themeName(id);
    note.querySelector<HTMLElement>('[data-note-house]')!.hidden = id === 'forge';
    note.hidden = false;
    clearTimeout(Number(note.dataset.t));
    note.dataset.t = String(window.setTimeout(() => (note.hidden = true), 9000));
  };
  note?.querySelector('[data-undo]')?.addEventListener('click', () => {
    if (undo === null) return;
    applyTheme(undo);
    undo = null;
    note.hidden = true;
  });
  note?.querySelector('[data-note-close]')?.addEventListener('click', () => (note.hidden = true));

  const strike = (x: number, y: number) => {
    if (breaking) return;
    breaking = true;
    undo = currentTheme();
    const next = nextTheme();
    if (still()) {
      applyTheme(next, 'fade');
      breaking = false;
      say(next);
      return;
    }
    shatter(x, y, () => applyTheme(next, 'instant')).then(() => {
      breaking = false;
      say(next);
    });
  };

  // B, unless the visitor is typing
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const t = e.target instanceof Element ? e.target : null;
    if (t?.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return;
    if (e.key === 'b' || e.key === 'B') {
      e.preventDefault();
      strike(innerWidth / 2, innerHeight / 2);
    }
  });
  // the hammer, thrown from the anvil
  addEventListener('forge:hammer', (e) => {
    const { x, y } = (e as CustomEvent<{ x: number; y: number }>).detail;
    strike(x, y);
  });
  // the breakpoint: once per visit, when the Debug chapter has settled, from "0x7C00"
  addEventListener('bench:chapter', (e) => {
    if ((e as CustomEvent<string>).detail !== 'debug') return;
    try {
      if (sessionStorage.getItem(SEEN)) return;
      sessionStorage.setItem(SEEN, '1');
    } catch {
      /* no storage: still once per page */
    }
    window.setTimeout(() => {
      const at = document.querySelector('#debug .mono-num')?.getBoundingClientRect();
      if (!at || at.bottom < 0 || at.top > innerHeight) return;
      strike(at.left + at.width / 2, at.top + at.height / 2);
    }, 700);
  });
}

// The geometry of a break: rays out from the hit, rings across them, a little jitter.
function breakAt(cx: number, cy: number) {
  const W = innerWidth;
  const H = innerHeight;
  const R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + 40;
  const rnd = (i: number, k: number) => {
    const v = Math.sin(i * 91.7 + k * 37.3 + cx * 0.013 + cy * 0.007) * 43758.5453;
    return v - Math.floor(v);
  };
  const RAYS = 17;
  const rings = [0.07, 0.17, 0.33, 0.58, 1].map((f) => f * R);
  const ang = Array.from({ length: RAYS }, (_, i) => ((i + rnd(i, 1) * 0.6) / RAYS) * Math.PI * 2);
  const pt = (i: number, ri: number) => {
    const a = ang[i % RAYS] + (rnd(i, ri + 5) - 0.5) * 0.12;
    const r = rings[ri] * (0.85 + rnd(i, ri) * 0.3);
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };
  const lines: string[] = [];
  const f = (q: number[]) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
  // radial cracks that wander a little, a few short links between them near the hit; most rays
  // stop before the edge
  for (let i = 0; i < RAYS; i++) {
    const reach = rnd(i, 40) < 0.35 ? rings.length - 2 : rings.length;
    let prev = [cx, cy];
    let d = `M${f(prev)}`;
    for (let ri = 0; ri < reach; ri++) {
      const next = pt(i, ri);
      for (let k = 1; k <= 3; k++) {
        const t = k / 3;
        const jx = k < 3 ? (rnd(i * 7 + k, ri + 50) - 0.5) * (next[0] - prev[0] + next[1] - prev[1]) * 0.08 : 0;
        const jy = k < 3 ? (rnd(i * 5 + k, ri + 60) - 0.5) * (next[1] - prev[1] - next[0] + prev[0]) * 0.08 : 0;
        d += ` L${f([prev[0] + (next[0] - prev[0]) * t + jx, prev[1] + (next[1] - prev[1]) * t + jy])}`;
      }
      prev = next;
    }
    lines.push(d);
  }
  for (let ri = 0; ri < 2; ri++) {
    for (let i = 0; i < RAYS; i++) {
      if (rnd(i, ri + 20) < (ri === 0 ? 0.3 : 0.65)) continue;
      lines.push(`M${f(pt(i, ri))} L${f(pt(i + 1, ri))}`);
    }
  }
  return { W, H, RAYS, rings, pt, rnd, d: lines.join(' ') };
}

// The cracks run out from the hit (about 0.2 s), then the pieces between them fall away over the
// new theme (1.4 s). The pieces are cut from the old theme: its ground, with an edge in its text
// colour, frozen on them before the swap.
function shatter(cx: number, cy: number, swap: () => void): Promise<void> {
  const g = breakAt(cx, cy);
  const ns = 'http://www.w3.org/2000/svg';
  const root = document.createElement('div');
  root.className = 'shatter';
  root.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${g.W} ${g.H}`);
  svg.setAttribute('width', String(g.W));
  svg.setAttribute('height', String(g.H));
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', g.d);
  path.setAttribute('class', 'crack');
  svg.append(path);
  root.append(svg);
  document.body.append(root);
  document.documentElement.classList.add('struck');
  setTimeout(() => document.documentElement.classList.remove('struck'), 400);

  return new Promise((resolve) => {
    setTimeout(() => {
      const cs = getComputedStyle(document.documentElement);
      root.style.setProperty('--shard-ground', cs.getPropertyValue('--ink-2').trim());
      root.style.setProperty('--shard-line', cs.getPropertyValue('--chalk').trim());
      const shards: { el: HTMLElement; vx: number; vy: number; va: number; x: number; y: number; a: number }[] = [];
      for (let ri = 0; ri < g.rings.length; ri++) {
        for (let i = 0; i < g.RAYS; i++) {
          const poly = ri === 0 ? [[cx, cy], g.pt(i, 0), g.pt(i + 1, 0)] : [g.pt(i, ri - 1), g.pt(i, ri), g.pt(i + 1, ri), g.pt(i + 1, ri - 1)];
          // the wrapper carries the edge (a drop-shadow outside the clip); the piece is clipped
          const wrap = document.createElement('div');
          wrap.className = 'shard-wrap';
          const el = document.createElement('div');
          el.className = 'shard';
          el.style.clipPath = `polygon(${poly.map((q) => `${q[0].toFixed(1)}px ${q[1].toFixed(1)}px`).join(',')})`;
          wrap.append(el);
          const mx = poly.reduce((s, q) => s + q[0], 0) / poly.length;
          const my = poly.reduce((s, q) => s + q[1], 0) / poly.length;
          wrap.style.transformOrigin = `${mx}px ${my}px`;
          root.append(wrap);
          const dx = mx - cx;
          const dy = my - cy;
          const d = Math.hypot(dx, dy) || 1;
          shards.push({ el: wrap, x: 0, y: 0, a: 0, vx: (dx / d) * (120 + g.rnd(i, ri) * 260), vy: (dy / d) * 90 - 160 - g.rnd(i, ri + 9) * 220, va: (g.rnd(i, ri + 3) - 0.5) * 6 });
        }
      }
      svg.remove();
      swap();
      const t0 = performance.now();
      let lastT = t0;
      const fall = (now: number) => {
        const dt = Math.min(0.033, (now - lastT) / 1000);
        lastT = now;
        for (const s of shards) {
          s.vy += 2200 * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.a += s.va * dt;
          s.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) rotate(${s.a.toFixed(3)}rad)`;
          s.el.style.opacity = String(Math.max(0, 1 - (now - t0) / 1400));
        }
        if (now - t0 < 1400) requestAnimationFrame(fall);
        else {
          root.remove();
          resolve();
        }
      };
      requestAnimationFrame(fall);
    }, 220);
  });
}
