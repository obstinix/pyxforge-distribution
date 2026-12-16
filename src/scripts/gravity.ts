// Terminal Gravity: grab any working panel (the editor, the explorer, the terminal, the build log,
// the machine, the debugger) by its title bar and it comes off the page. It follows the pointer;
// let go and gravity takes it: it bounces, rings on a hard landing, settles at the foot of the
// screen and piles on panels already lying there, still working. A panel in the hand has a crimson
// edge. Double-click a loose panel's title bar, or "Put the panels back", and each panel
// flies home into the place it left (a FLIP: the page kept its place for it).
//
// Once a thrown panel has settled, it folds into a tab (its title bar, 280 px wide) and slides into
// a stack at the bottom right, so a resting panel never covers the page. A tab can be thrown again;
// a click (or a tap) on a loose panel's title bar unfolds it there, and another folds it back.
//
// Mouse: press and drag the title bar. Touch: press and hold the title bar, then drag, so a swipe
// still scrolls the page. Reduced motion: panels drop straight to rest and go home without flight.
const TINTS = ['crimson'];
const LOOSE_SCALE = 0.82;
const TAB_W = 280; // a folded panel: its title bar at this width
const DOCK_GAP = 8;
const DOCK_DELAY = 650; // ms a panel lies where it landed before it folds
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
// the width panels move in: the viewport less its scrollbar
const vw = () => document.documentElement.clientWidth;

interface Body {
  el: HTMLElement;
  slot: HTMLElement;
  x: number;
  y: number;
  sc: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  w: number;
  h: number;
  held: boolean;
  resting: boolean;
  full: { w: number; h: number }; // its size unfolded
  tab: boolean; // folded to its title bar
  docked: boolean; // parked in the stack at the bottom right
  timer: number;
}

export function mountGravity() {
  const layer = document.createElement('div');
  layer.className = 'gravity-layer';
  document.body.append(layer);
  const bodies = new Map<HTMLElement, Body>();
  const tidy = document.querySelectorAll<HTMLButtonElement>('[data-tidy]');
  let raf = 0;
  let last = 0;
  const showTidy = () => tidy.forEach((t) => (t.hidden = bodies.size === 0));
  const target = (b: Body) => (b.tab ? 1 : LOOSE_SCALE);

  // ---- the resting zone: folded tabs stacked at the bottom right ---------------------------------
  const glide = (b: Body) => {
    if (still) return place(b);
    b.el.style.transition = 'transform 0.42s cubic-bezier(0.2, 0, 0, 1)';
    place(b);
    window.setTimeout(() => b.el.style.removeProperty('transition'), 460);
  };
  const layoutDocks = () => {
    let y = innerHeight - 12;
    for (const b of bodies.values()) {
      if (!b.docked) continue;
      b.x = vw() - 12 - b.w / 2;
      b.y = y - b.h / 2;
      y -= b.h + DOCK_GAP;
      glide(b);
    }
    document.documentElement.classList.toggle('has-dock', [...bodies.values()].some((b) => b.docked));
    // how tall the stack is, for anything else that lives in that corner
    document.documentElement.style.setProperty('--dock-h', `${Math.round(innerHeight - 12 - y)}px`);
  };
  const fold = (b: Body, on: boolean) => {
    b.tab = on;
    b.el.classList.toggle('docked', on);
    b.el.style.width = `${on ? TAB_W : b.full.w}px`;
    b.w = on ? TAB_W : b.full.w;
    b.h = on ? b.el.offsetHeight : b.full.h;
    b.sc = target(b);
    b.a = 0;
  };
  const dock = (b: Body) => {
    clearTimeout(b.timer);
    fold(b, true);
    b.docked = true;
    b.resting = true;
    b.vx = b.vy = b.va = 0;
    layoutDocks();
  };
  // a click on a loose panel's bar: unfold a tab where it is (fully on screen), or fold it back
  const toggle = (b: Body) => {
    clearTimeout(b.timer);
    if (b.tab) {
      b.docked = false;
      fold(b, false);
      const { hx, hy } = half(b);
      b.x = Math.min(vw() - 12 - hx, Math.max(12 + hx, b.x));
      b.y = innerHeight - 12 - hy;
      b.resting = true;
      glide(b);
      layoutDocks();
    } else dock(b);
  };

  const place = (b: Body) => {
    b.el.style.transform = `translate(${(b.x - b.w / 2).toFixed(1)}px, ${(b.y - b.h / 2).toFixed(1)}px) rotate(${b.a.toFixed(4)}rad) scale(${b.sc.toFixed(3)})`;
    // a contact shadow that tightens as the panel nears the floor
    const lift = Math.max(0, Math.min(1, (innerHeight - (b.y + (b.h * b.sc) / 2)) / 400));
    b.el.style.setProperty('--lift', lift.toFixed(3));
  };
  const half = (b: Body) => {
    const c = Math.abs(Math.cos(b.a));
    const s2 = Math.abs(Math.sin(b.a));
    return { hx: ((b.w * c + b.h * s2) / 2) * b.sc, hy: ((b.w * s2 + b.h * c) / 2) * b.sc };
  };

  // Home: a FLIP from where the panel lies into the slot the page kept for it.
  const home = (b: Body) => {
    clearTimeout(b.timer);
    bodies.delete(b.el);
    b.el.classList.remove('docked');
    b.el.style.removeProperty('transition');
    const from = b.el.getBoundingClientRect();
    b.slot.replaceWith(b.el);
    b.el.classList.remove('loose', 'held');
    b.el.style.removeProperty('transform');
    b.el.style.removeProperty('--lift');
    b.el.style.removeProperty('width');
    const to = b.el.getBoundingClientRect();
    if (!still && to.width) {
      const dx = from.left - to.left;
      const dy = from.top - to.top;
      const s = from.width / to.width;
      b.el.animate(
        [
          { transformOrigin: 'top left', transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(${b.a}rad)` },
          { transformOrigin: 'top left', transform: 'none' },
        ],
        { duration: 620, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
      );
    }
    showTidy();
    for (const o of bodies.values()) if (!o.docked) o.resting = false; // what lay on it falls
    layoutDocks();
    loop();
  };

  const detach = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const slot = document.createElement('div');
    slot.className = 'gravity-slot';
    slot.style.height = `${h}px`;
    el.replaceWith(slot);
    el.style.width = `${w}px`;
    layer.append(el);
    el.classList.add('loose');
    const b: Body = { el, slot, x: r.left + r.width / 2, y: r.top + r.height / 2, sc: r.width / w, vx: 0, vy: 0, a: 0, va: 0, w, h, held: true, resting: false, full: { w, h }, tab: false, docked: false, timer: 0 };
    bodies.set(el, b);
    showTidy();
    dispatchEvent(new CustomEvent('gravity:loose', { detail: el.id }));
    return b;
  };

  const grab = (el: HTMLElement, sx: number, sy: number) => {
    const known = bodies.get(el);
    const b = known ?? detach(el);
    clearTimeout(b.timer);
    b.held = true;
    b.resting = false;
    if (b.docked) {
      // a tab leaves the stack as soon as it is taken
      b.docked = false;
      layoutDocks();
    }
    let travel = 0;
    el.classList.add('held');
    const i = TINTS.indexOf(el.dataset.tint ?? '');
    el.dataset.tint = TINTS[(i + 1) % TINTS.length];
    const ox = sx - b.x;
    const oy = sy - b.y;
    let px = sx;
    let py = sy;
    let pt = performance.now();
    const move = (ev: PointerEvent) => {
      ev.preventDefault();
      const now = performance.now();
      const dt = Math.max(1, now - pt) / 1000;
      b.vx = b.vx * 0.4 + ((ev.clientX - px) / dt) * 0.6;
      b.vy = b.vy * 0.4 + ((ev.clientY - py) / dt) * 0.6;
      travel += Math.abs(ev.clientX - px) + Math.abs(ev.clientY - py);
      b.x = ev.clientX - ox;
      b.y = ev.clientY - oy;
      b.a = Math.max(-0.3, Math.min(0.3, b.vx * 0.00016));
      b.sc += (target(b) - b.sc) * 0.12;
      px = ev.clientX;
      py = ev.clientY;
      pt = now;
      place(b);
    };
    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      el.classList.remove('held');
      b.held = false;
      // a click without a drag on a panel already loose folds or unfolds it, where it is
      if (known && travel < 4) {
        toggle(b);
        return;
      }
      b.va = Math.max(-2.5, Math.min(2.5, b.vx * 0.003));
      b.resting = false;
      loop();
    };
    addEventListener('pointermove', move, { passive: false });
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    place(b);
  };

  const step = (b: Body, dt: number) => {
    if (b.held || b.resting) return false;
    if (still) {
      // no flight: straight into the resting zone
      dock(b);
      return false;
    }
    const G = 2800;
    b.sc += (target(b) - b.sc) * Math.min(1, dt * 5);
    b.vy += G * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.a += b.va * dt;
    const { hx, hy } = half(b);
    // the floor is the foot of the screen, or the top of a panel already lying under this one
    let floor = innerHeight - 8 - hy;
    for (const o of bodies.values()) {
      if (o === b || o.held || o.docked) continue;
      const oh = half(o);
      const overlap = Math.min(b.x + hx, o.x + oh.hx) - Math.max(b.x - hx, o.x - oh.hx);
      if (overlap > Math.min(hx, oh.hx) * 0.35 && b.y < o.y) floor = Math.min(floor, o.y - oh.hy - hy + 6);
    }
    let onFloor = false;
    if (b.y >= floor) {
      b.y = floor;
      onFloor = true;
      if (b.vy > 520) {
        b.el.classList.remove('clink');
        void b.el.offsetWidth;
        b.el.classList.add('clink');
        dispatchEvent(new CustomEvent('gravity:land', { detail: Math.min(1, b.vy / 2400) }));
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
    if (b.x + hx > vw() - 8) {
      b.x = vw() - 8 - hx;
      b.vx = -Math.abs(b.vx) * 0.45;
      b.va *= -0.6;
    }
    if (onFloor) {
      const rest = Math.sign(b.a || 1) * Math.min(Math.abs(b.a), 0.04);
      b.a += (rest - b.a) * Math.min(1, dt * 10);
      b.va = 0;
      b.vx *= Math.pow(0.03, dt);
    } else b.va *= Math.pow(0.6, dt);
    place(b);
    const flat = Math.abs(b.a) <= 0.041;
    const done = onFloor && flat && b.vy === 0 && Math.abs(b.vx) < 5 && Math.abs(target(b) - b.sc) < 0.01;
    if (done) {
      b.resting = true;
      // it has landed: after a moment it folds and slides into the resting zone
      b.timer = window.setTimeout(() => {
        if (b.resting && !b.held && bodies.has(b.el)) dock(b);
      }, DOCK_DELAY);
    }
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
    for (const b of bodies.values()) if (!b.docked) b.resting = false;
    layoutDocks();
    loop();
  });

  // A grab starts on a panel's title bar (not its buttons). Touch needs a short hold first.
  const barOf = (t: EventTarget | null) => {
    const el = t as HTMLElement | null;
    if (!el?.closest || el.closest('button, a, input, select, textarea')) return null;
    const bar = el.closest<HTMLElement>('[data-gravity-bar]');
    const panel = bar?.closest<HTMLElement>('[data-gravity]');
    return panel ?? null;
  };
  addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0) return;
      const panel = barOf(e.target);
      if (!panel) return;
      if (e.pointerType !== 'touch') {
        e.preventDefault();
        grab(panel, e.clientX, e.clientY);
        return;
      }
      const sx = e.clientX;
      const sy = e.clientY;
      let gone = false;
      const cancel = () => {
        gone = true;
        clearTimeout(timer);
        removeEventListener('pointermove', drift);
        removeEventListener('pointerup', cancel);
      };
      const drift = (ev: PointerEvent) => {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 10) cancel();
      };
      // a tap (no hold, no swipe) on a loose panel's bar folds or unfolds it
      const tap = () => {
        const quick = !gone;
        cancel();
        const b = bodies.get(panel);
        if (quick && b) toggle(b);
      };
      const timer = window.setTimeout(() => {
        if (gone) return;
        cancel();
        navigator.vibrate?.(12);
        grab(panel, sx, sy);
      }, 320);
      addEventListener('pointermove', drift);
      addEventListener('pointerup', tap, { once: true });
    },
    true,
  );
  addEventListener('dblclick', (e) => {
    const p = barOf(e.target);
    const b = p && bodies.get(p);
    if (b) home(b);
  });
  tidy.forEach((t) => t.addEventListener('click', () => [...bodies.values()].forEach(home)));
  showTidy();
}
