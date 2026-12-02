// The bench's easter eggs, for visitors who push on it.
//
// 1. Loose panels. Grab a floating panel by its title bar and it comes off the bench: it follows the
//    pointer, and when let go, gravity takes it; it bounces and settles at the foot of the screen,
//    still working. Each grab tints it the next colour of the mark (crimson, amber, sage, chalk).
//    Double-click a loose panel's title bar, or use "Tidy the bench", to send panels home.
// 2. The hammer. Carry it (drag rather than click) and let go: it hits the screen. The glass cracks
//    from where it hit, then shatters and falls away, and the visitor lands in the other dimension.
// 3. The other dimension: "inside the machine", an amber phosphor screen (html[data-dim=phosphor]);
//    the bench redraws itself as glowing wireframe. Remembered per visitor; the HUD leads back.
//
// Wide screens with a fine pointer only: on touch, a grab would fight the page's scroll.
const TINTS = ['crimson', 'amber', 'sage', 'chalk'];
const LOOSE_SCALE = 0.8; // a loose panel settles at a size that stays readable and usable
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Body {
  el: HTMLElement;
  key: string;
  x: number; // centre, in viewport pixels
  y: number;
  sc: number; // shown scale, easing toward LOOSE_SCALE

  vx: number;
  vy: number;
  a: number;
  va: number;
  w: number;
  h: number;
  held: boolean;
  resting: boolean;
}

export function mountEggs() {
  const layer = document.createElement('div');
  layer.className = 'bench-loose';
  document.body.append(layer);
  const bodies = new Map<HTMLElement, Body>();
  const tidy = document.querySelector<HTMLButtonElement>('[data-hud="tidy"]');
  const dimBtn = document.querySelector<HTMLButtonElement>('[data-hud="dim"]');
  let raf = 0;
  let last = 0;

  const showTidy = () => {
    if (tidy) tidy.hidden = bodies.size === 0;
  };

  // ---- loose panels ---------------------------------------------------------------------------
  const release = (b: Body) => {
    b.held = false;
    b.resting = false;
    loop();
  };
  const home = (b: Body) => {
    bodies.delete(b.el);
    b.el.classList.remove('loose', 'held');
    b.el.style.removeProperty('transform');
    b.el.style.removeProperty('left');
    b.el.style.removeProperty('top');
    dispatchEvent(new CustomEvent('bench:attach', { detail: b.key }));
    showTidy();
    for (const o of bodies.values()) o.resting = false; // what lay on it falls
    loop();
  };
  const grab = (el: HTMLElement, e: PointerEvent) => {
    let b = bodies.get(el);
    if (!b) {
      // Come off the bench where the panel stands now, at the size it shows.
      const r = el.getBoundingClientRect();
      const key = el.dataset.lift ?? '';
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const sc = Math.min(0.95, Math.max(0.35, r.width / w));
      dispatchEvent(new CustomEvent('bench:detach', { detail: key }));
      layer.append(el);
      el.classList.add('loose');
      b = { el, key, x: r.left + r.width / 2, y: r.top + r.height / 2, sc, vx: 0, vy: 0, a: 0, va: 0, w, h, held: true, resting: false };
      bodies.set(el, b);
      showTidy();
    }
    b.held = true;
    b.resting = false;
    el.classList.add('held');
    const i = TINTS.indexOf(el.dataset.tint ?? '');
    el.dataset.tint = TINTS[(i + 1) % TINTS.length];
    const ox = e.clientX - b.x; // hold the panel where it was taken
    const oy = e.clientY - b.y;
    let px = e.clientX;
    let py = e.clientY;
    let pt = performance.now();
    const move = (ev: PointerEvent) => {
      const now = performance.now();
      const dt = Math.max(1, now - pt) / 1000;
      b!.vx = b!.vx * 0.4 + ((ev.clientX - px) / dt) * 0.6;
      b!.vy = b!.vy * 0.4 + ((ev.clientY - py) / dt) * 0.6;
      b!.x = ev.clientX - ox;
      b!.y = ev.clientY - oy;
      b!.a = Math.max(-0.3, Math.min(0.3, b!.vx * 0.00016));
      b!.sc += (LOOSE_SCALE - b!.sc) * 0.12;
      px = ev.clientX;
      py = ev.clientY;
      pt = now;
      place(b!);
    };
    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      el.classList.remove('held');
      b!.va = Math.max(-5, Math.min(5, b!.vx * 0.004));
      release(b!);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    place(b);
  };
  const place = (b: Body) => {
    b.el.style.transform = `translate(${(b.x - b.w / 2).toFixed(1)}px, ${(b.y - b.h / 2).toFixed(1)}px) rotate(${b.a.toFixed(4)}rad) scale(${b.sc.toFixed(3)})`;
  };
  // half the axis-aligned size of the panel as shown (rotated and scaled)
  const half = (b: Body) => {
    const c = Math.abs(Math.cos(b.a));
    const s2 = Math.abs(Math.sin(b.a));
    return { hx: ((b.w * c + b.h * s2) / 2) * b.sc, hy: ((b.w * s2 + b.h * c) / 2) * b.sc };
  };
  const step = (b: Body, dt: number) => {
    if (b.held || b.resting) return false;
    const G = 2800;
    b.sc += (LOOSE_SCALE - b.sc) * Math.min(1, dt * 5);
    b.vy += G * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.a += b.va * dt;
    const { hx, hy } = half(b);
    // The floor is the foot of the screen, or the top of a panel already lying under this one:
    // loose panels pile up instead of passing through each other.
    let floor = innerHeight - 8 - hy;
    for (const o of bodies.values()) {
      if (o === b || o.held) continue;
      const oh = half(o);
      const overlap = Math.min(b.x + hx, o.x + oh.hx) - Math.max(b.x - hx, o.x - oh.hx);
      if (overlap > Math.min(hx, oh.hx) * 0.35 && b.y < o.y) floor = Math.min(floor, o.y - oh.hy - hy + 6);
    }
    let onFloor = false;
    if (b.y >= floor) {
      b.y = floor;
      onFloor = true;
      // a hard landing rings: the panel's edge flashes
      if (b.vy > 520) {
        b.el.classList.remove('clink');
        void b.el.offsetWidth;
        b.el.classList.add('clink');
      }
      if (b.vy > 0) b.vy *= -0.3;
      if (Math.abs(b.vy) < 70) b.vy = 0;
      b.vx *= 0.8;
      b.va *= 0.4;
    }
    if (b.x - hx < 8) {
      b.x = 8 + hx;
      b.vx = Math.abs(b.vx) * 0.45;
      b.va *= -0.6;
    }
    if (b.x + hx > innerWidth - 8) {
      b.x = innerWidth - 8 - hx;
      b.vx = -Math.abs(b.vx) * 0.45;
      b.va *= -0.6;
    }
    if (onFloor) {
      // lying on the floor it settles nearly flat, keeping a little of the tilt it landed with
      const rest = Math.sign(b.a || 1) * Math.min(Math.abs(b.a), 0.04);
      b.a += (rest - b.a) * Math.min(1, dt * 8);
      b.vx *= Math.pow(0.03, dt);
    } else {
      b.va *= Math.pow(0.6, dt);
    }
    place(b);
    const done = onFloor && b.vy === 0 && Math.abs(b.vx) < 5 && Math.abs(LOOSE_SCALE - b.sc) < 0.01 && Math.abs(b.a - Math.sign(b.a || 1) * Math.min(Math.abs(b.a), 0.04)) < 0.002;
    if (done) b.resting = true;
    return !done;
  };
  const loop = () => {
    if (raf) return;
    last = performance.now();
    const tick = (now: number) => {
      raf = 0;
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      let any = false;
      for (const b of bodies.values()) any = step(b, dt) || any;
      if (any) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };
  addEventListener('resize', () => {
    for (const b of bodies.values()) b.resting = false;
    loop();
  });

  // A grab starts on a panel's title bar (not its buttons), lifted or already loose.
  addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || e.pointerType === 'touch') return;
      const bar = (e.target as HTMLElement).closest<HTMLElement>('.glass-bar');
      if (!bar || (e.target as HTMLElement).closest('button, a, input')) return;
      const el = bar.closest<HTMLElement>('.glass');
      if (!el || !(el.classList.contains('lifted') || el.classList.contains('loose'))) return;
      e.preventDefault();
      grab(el, e);
    },
    true,
  );
  addEventListener('dblclick', (e) => {
    const bar = (e.target as HTMLElement).closest<HTMLElement>('.glass-bar');
    const b = bar && bodies.get(bar.closest<HTMLElement>('.glass')!);
    if (b) home(b);
  });
  tidy?.addEventListener('click', () => [...bodies.values()].forEach(home));

  // ---- the hammer and the glass -----------------------------------------------------------------
  // The first throw only cracks the glass (the cracks heal after a while); a second throw while it
  // is cracked shatters it.
  let breaking = false;
  let cracked: { root: HTMLElement; timer: number } | null = null;
  const heal = () => {
    if (!cracked) return;
    const { root, timer } = cracked;
    clearTimeout(timer);
    root.classList.add('healing');
    setTimeout(() => root.remove(), 900);
    cracked = null;
  };
  // B throws the hammer at the middle of the screen from anywhere on the page (not while typing);
  // Escape mends a crack at once.
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target instanceof Element ? e.target : null;
    if (t?.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return;
    if (e.key === 'Escape' && cracked) {
      heal();
      return;
    }
    if (e.key === 'b' || e.key === 'B') {
      if (!document.querySelector('[data-bench] canvas')) return;
      e.preventDefault();
      dispatchEvent(new CustomEvent('bench:hammer-drop', { detail: { x: innerWidth / 2, y: innerHeight / 2 } }));
    }
  });
  addEventListener('bench:hammer-drop', (e) => {
    if (breaking) return;
    const { x, y } = (e as CustomEvent<{ x: number; y: number }>).detail;
    if (!cracked) {
      const root = crack(x, y);
      const timer = window.setTimeout(heal, 9000);
      cracked = { root, timer };
      return;
    }
    clearTimeout(cracked.timer);
    cracked.root.remove();
    cracked = null;
    breaking = true;
    shatter(x, y, () => {
      setDim(document.documentElement.dataset.dim === 'phosphor' ? '' : 'phosphor');
    }, true).then(() => (breaking = false));
  });

  const setDim = (d: string) => {
    if (d) document.documentElement.dataset.dim = d;
    else delete document.documentElement.dataset.dim;
    try {
      if (d) localStorage.setItem('pyx-dim', d);
      else localStorage.removeItem('pyx-dim');
    } catch {
      /* storage blocked: the dimension lasts this visit */
    }
    if (dimBtn) {
      dimBtn.hidden = !d;
    }
    dispatchEvent(new CustomEvent('bench:dimension', { detail: d }));
  };
  dimBtn?.addEventListener('click', () => {
    if (still) return setDim('');
    const r = dimBtn.getBoundingClientRect();
    breaking = true;
    shatter(r.left + r.width / 2, r.top, () => setDim('')).then(() => (breaking = false));
  });
  try {
    if (localStorage.getItem('pyx-dim') === 'phosphor') setDim('phosphor');
  } catch {
    /* no storage */
  }
}

// Cracks run out from the hit, rings join them, then the pieces between fall away over the new
// dimension. Shards are cut as polygons between neighbouring rays and rings.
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
  // Glass breaks in radial cracks that wander a little, and only a few short links between them
  // near the hit; most rays stop before the edge.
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

// Draws the cracks and the flash of a hit, and returns the layer that holds them.
function crack(cx: number, cy: number) {
  const g = breakAt(cx, cy);
  const ns = 'http://www.w3.org/2000/svg';
  const root = document.createElement('div');
  root.className = 'shatter cracked';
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
  const flash = document.createElement('div');
  flash.className = 'shatter-flash';
  flash.style.setProperty('--x', `${cx}px`);
  flash.style.setProperty('--y', `${cy}px`);
  root.append(flash);
  document.body.append(root);
  document.documentElement.classList.add('struck');
  setTimeout(() => document.documentElement.classList.remove('struck'), 400);
  return root;
}

function shatter(cx: number, cy: number, swap: () => void, quick = false): Promise<void> {
  const { RAYS, rings, pt, rnd } = breakAt(cx, cy);
  const root = crack(cx, cy);
  root.classList.remove('cracked');
  const svg = root.querySelector('svg')!;

  return new Promise((resolve) => {
    const crackTime = still ? 120 : quick ? 220 : 650;
    setTimeout(() => {
      // pieces: a cell between ray i and i+1, ring r and r+1
      const shards: { el: HTMLElement; vx: number; vy: number; va: number; x: number; y: number; a: number }[] = [];
      for (let ri = 0; ri < rings.length; ri++) {
        for (let i = 0; i < RAYS; i++) {
          const poly = ri === 0 ? [[cx, cy], pt(i, 0), pt(i + 1, 0)] : [pt(i, ri - 1), pt(i, ri), pt(i + 1, ri), pt(i + 1, ri - 1)];
          const el = document.createElement('div');
          el.className = 'shard';
          el.style.clipPath = `polygon(${poly.map((q) => `${q[0].toFixed(1)}px ${q[1].toFixed(1)}px`).join(',')})`;
          const mx = poly.reduce((s, q) => s + q[0], 0) / poly.length;
          const my = poly.reduce((s, q) => s + q[1], 0) / poly.length;
          el.style.transformOrigin = `${mx}px ${my}px`;
          root.append(el);
          const dx = mx - cx;
          const dy = my - cy;
          const d = Math.hypot(dx, dy) || 1;
          shards.push({ el, x: 0, y: 0, a: 0, vx: (dx / d) * (120 + rnd(i, ri) * 260), vy: (dy / d) * 90 - 160 - rnd(i, ri + 9) * 220, va: (rnd(i, ri + 3) - 0.5) * 6 });
        }
      }
      svg.remove();
      swap();
      let t0 = performance.now();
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
        if (now - t0 < 1400 && !still) requestAnimationFrame(fall);
        else {
          root.remove();
          resolve();
        }
      };
      requestAnimationFrame(fall);
    }, crackTime);
  });
}
