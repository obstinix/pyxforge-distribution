// Panels with weight. Any working panel can be taken by its title bar and pulled off the page. It is
// then a body: it can be thrown, it hits the others and the edges of the window, and comes to rest at
// the foot of it. The page keeps its place, drawn in characters, and it goes on working all the while.
// A panel left lying folds to its title bar and parks in a stack at the right edge, so it never lies over
// what somebody is reading; its button opens it again. Away from the part of the page they came from the
// stack is out of sight, and the button that sends them home remains.
import { $$, calm, say } from '../ui/env';
import { step, wake, type Box, type World } from './bodies';

const BAR_W = 236;
const LIE = 1700; // ms a panel lies open before it folds
const LOOSE = { w: 380, h: 262 }; // the size of each when several are let go, so that they have room to fall

interface Loose extends Box {
  el: HTMLElement;
  slot: HTMLElement;
  full: { w: number; h: number };
  /** Its size on the page. */
  own: { w: number; h: number };
  folded: boolean;
  /** Folded and on its way to, or at, its place in the stack at the right edge. */
  parked: boolean;
  landed: number;
  z: number;
  /** While it is held: puts it back under the hand after it has changed size. */
  seat?: () => void;
}

const loose = new Map<HTMLElement, Loose>();
const world: World = { boxes: [], gravity: [0, 2600], left: 6, right: 0, floor: 0 };
let layer: HTMLElement;
let raf = 0;
let last = 0;
let top = 1;

const name = (el: HTMLElement) => el.dataset.panel ?? 'panel';
const announce = () => {
  document.documentElement.classList.toggle('has-loose', loose.size > 0);
  near();
  document.dispatchEvent(new CustomEvent('loosechange', { detail: loose.size }));
};

function room(): void {
  const bar = document.querySelector<HTMLElement>('.status');
  world.right = document.documentElement.clientWidth - 6;
  world.floor = innerHeight - (bar?.offsetHeight ?? 0) - 6;
}

function place(b: Loose): void {
  // At rest it lies straight and on whole pixels, or its text would be soft.
  const rest = (b.asleep || b.parked) && Math.abs(Math.atan2(Math.sin(b.a), Math.cos(b.a))) < 0.03;
  const [x, y] = [b.x - b.w / 2, b.y - b.h / 2];
  b.el.style.transform = rest ? `translate(${Math.round(x)}px, ${Math.round(y)}px)` : `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${b.a.toFixed(4)}rad)`;
}

/** Moves a panel to another parent without losing how far its lists were scrolled. */
function carry(el: HTMLElement, move: () => void): void {
  const at = [...el.querySelectorAll<HTMLElement>('*')].filter((x) => x.scrollTop || x.scrollLeft).map((x) => [x, x.scrollTop, x.scrollLeft] as const);
  move();
  for (const [x, t, l] of at) (x.scrollTop = t), (x.scrollLeft = l);
}

/** Takes a panel off the page. One pulled by hand keeps its size; of many let go together each is smaller. */
function detach(el: HTMLElement, small = false): Loose {
  const r = el.getBoundingClientRect();
  const slot = document.createElement('div');
  slot.className = 'slot';
  slot.style.cssText = `height:${r.height}px;grid-area:${getComputedStyle(el).gridArea}`;
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'slot-btn';
  back.textContent = `${el.querySelector('h3, .pane-name')?.textContent ?? name(el)}: loose. Bring it back`;
  slot.append(back);
  el.replaceWith(slot);
  // Its size first: a list that is not cut off has nothing to be scrolled by.
  el.style.width = `${r.width}px`;
  el.style.height = `${r.height}px`;
  carry(el, () => layer.append(el));
  el.classList.add('is-loose');
  const b: Loose = { el, slot, x: r.left + r.width / 2, y: r.top + r.height / 2, a: 0, vx: 0, vy: 0, va: 0, w: r.width, h: r.height, own: { w: r.width, h: Math.min(r.height, innerHeight * 0.72) }, full: small ? { w: Math.min(r.width, LOOSE.w), h: Math.min(r.height, LOOSE.h) } : { w: r.width, h: Math.min(r.height, innerHeight * 0.72) }, folded: false, parked: false, landed: 0, z: ++top };
  back.addEventListener('click', () => home(b));
  el.style.zIndex = String(b.z);
  loose.set(el, b);
  world.boxes.push(b);
  wake(world);
  announce();
  place(b);
  return b;
}

/** Folds a panel to its title bar, or opens it to its size, about its own middle. */
function fold(b: Loose, on: boolean): void {
  if (b.folded === on) return;
  b.folded = on;
  b.parked = on;
  if (on) b.full = b.own; // opened again, it has room for what it shows
  b.held = false;
  const bar = b.el.querySelector<HTMLElement>('.pane-bar')!;
  b.el.classList.toggle('is-folded', on);
  const btn = b.el.querySelector<HTMLButtonElement>('[data-fold]');
  btn?.setAttribute('aria-expanded', String(!on));
  if (btn) btn.textContent = on ? 'Open' : 'Fold';
  const w = on ? BAR_W : Math.min(b.full.w, world.right - world.left - 8);
  const h = on ? bar.offsetHeight + 2 : Math.min(b.full.h, world.floor - 70);
  if (!on) {
    // It opens upright, inside the window.
    b.a = 0;
    b.y = world.floor - h / 2 - 1;
    b.x = Math.min(world.right - w / 2, Math.max(world.left + w / 2, b.x));
    b.el.style.zIndex = String((b.z = ++top));
  } else b.a = Math.atan2(Math.sin(b.a), Math.cos(b.a));
  b.w = w;
  b.h = h;
  b.el.style.width = `${w}px`;
  b.el.style.height = `${h}px`;
  place(b);
  wake(world);
  rouse();
}

/** Back into the place the page kept for it. */
function home(b: Loose): void {
  const { el, slot } = b;
  const from = el.getBoundingClientRect();
  const had = el.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
  const angle = b.a;
  loose.delete(el);
  world.boxes = world.boxes.filter((x) => x !== b);
  carry(el, () => slot.replaceWith(el));
  el.classList.remove('is-loose', 'is-held', 'is-folded');
  const at = [...el.querySelectorAll<HTMLElement>('.lines, .hex, .term-log')].map((x) => [x, x.scrollTop] as const);
  for (const p of ['width', 'height', 'transform', 'zIndex'] as const) el.style[p] = '';
  for (const [x, t] of at) x.scrollTop = t;
  const to = el.getBoundingClientRect();
  had?.focus({ preventScroll: true });
  if (!calm() && to.width) {
    const dx = from.left + from.width / 2 - to.left - to.width / 2;
    const dy = from.top + from.height / 2 - to.top - to.height / 2;
    el.style.zIndex = '30';
    el.animate([{ transform: `translate(${dx}px, ${dy}px) rotate(${angle}rad) scale(${Math.min(1, from.width / to.width)})` }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(0.2, 0.9, 0.2, 1)' }).finished.finally(() => (el.style.zIndex = ''));
  }
  const btn = el.querySelector<HTMLButtonElement>('[data-fold]');
  if (btn) btn.textContent = 'Fold';
  announce();
  wake(world);
  rouse();
}

export function sendHome(): void {
  const n = loose.size;
  [...loose.values()].forEach(home);
  if (n) say(n === 1 ? 'The panel is back in its place.' : 'The panels are back in their places.');
}

/** Lets go of every panel on the page that can be seen, or of all when none can. */
export function dropAll(): number {
  const all = $$('[data-panel]').filter((p) => !loose.has(p) && p.offsetParent);
  const seen = all.filter((p) => {
    const r = p.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  });
  seen.forEach((p, i) => {
    const b = detach(p, true);
    // Not all at once: each has its own nudge, turn and moment.
    b.vx = (i - (seen.length - 1) / 2) * 40 + (Math.random() - 0.5) * 420;
    b.vy = -Math.random() * 260;
    b.va = (Math.random() - 0.5) * 3.4;
  });
  if (seen.length) say(`${seen.length} ${seen.length === 1 ? 'panel' : 'panels'} let go.`);
  wake(world);
  rouse();
  return seen.length;
}
export const looseCount = (): number => loose.size;

/** Whether the place the panels came from can be seen. */
function near(): void {
  const here = [...loose.values()].some((b) => {
    const r = b.slot.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  });
  document.documentElement.classList.toggle('is-away', loose.size > 0 && !here);
}

function rouse(): void {
  if (raf) return;
  last = performance.now();
  raf = requestAnimationFrame(tick);
}

function tick(now: number): void {
  raf = move(now) ? requestAnimationFrame(tick) : 0;
}

/** One picture's worth of time. Returns whether anything still moves. */
function move(now: number): boolean {
  room();
  const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
  last = now;
  if (calm()) {
    // No flight: whatever was let go lies folded in the corner at once.
    let y = world.floor;
    for (const b of loose.values()) {
      if (b.held) continue;
      if (!b.folded && !b.landed) fold(b, true);
      if (b.folded) {
        b.a = 0;
        b.x = world.right - b.w / 2;
        b.y = y - b.h / 2;
        y -= b.h + 4;
      }
      b.landed = now;
      place(b);
    }
    return false;
  }
  let busy = false;
  // Folded panels lie in a stack at the right edge, one bar on the other. They are fixed there for the
  // rest, which can still land on them.
  let y = world.floor;
  for (const b of loose.values()) {
    if (!b.parked) continue;
    const [gx, gy] = [world.right - b.w / 2, y - b.h / 2];
    y -= b.h + 4;
    const e = 1 - Math.exp(-dt * 9);
    b.x += (gx - b.x) * e;
    b.y += (gy - b.y) * e;
    b.a += -b.a * e;
    b.vx = b.vy = b.va = 0;
    b.held = true;
    if (Math.abs(gx - b.x) + Math.abs(gy - b.y) > 0.4) busy = true;
  }
  // A panel just taken off the page draws together to its loose size.
  for (const b of loose.values()) {
    if (b.folded || (Math.abs(b.w - b.full.w) < 0.5 && Math.abs(b.h - b.full.h) < 0.5)) continue;
    const e = 1 - Math.exp(-dt * 13);
    b.w += (b.full.w - b.w) * e;
    b.h += (b.full.h - b.h) * e;
    b.el.style.width = `${b.w}px`;
    b.el.style.height = `${b.h}px`;
    b.asleep = false;
    busy = true;
  }
  for (const b of loose.values()) {
    if (b.held || b.asleep) continue;
    // An open panel rights itself as it settles.
    const lean = Math.atan2(Math.sin(b.a), Math.cos(b.a));
    if (Math.hypot(b.vx, b.vy) < 520) b.va = (b.va - lean * 70 * dt) * Math.exp(-dt * 3);
  }
  if (step(world, dt)) busy = true;
  for (const b of loose.values()) {
    if (b.parked) {
      place(b);
      continue;
    }
    if (b.held) {
      busy = true;
      b.landed = 0;
      b.seat?.();
    } else if (b.asleep || Math.hypot(b.vx, b.vy) < 60) {
      if (!b.landed) b.landed = now;
      const used = b.el.matches(':hover, :focus-within') || b.el.dataset.keep === 'true';
      if (used) b.landed = now;
      busy = true;
      // Left alone, it folds; a bar that was thrown goes back to the stack.
      if (now - b.landed > LIE) b.folded ? (b.parked = true) : fold(b, true);
    } else b.landed = 0;
    place(b);
  }
  return busy;
}

function grab(el: HTMLElement, id: number, sx: number, sy: number): void {
  const b = loose.get(el) ?? detach(el);
  b.parked = false;
  b.held = true;
  b.asleep = false;
  delete el.dataset.keep;
  el.classList.add('is-held');
  el.style.zIndex = String((b.z = ++top));
  wake(world);
  rouse();
  // The point under the hand stays under the hand, wherever on the bar it was taken.
  const c = Math.cos(-b.a);
  const s = Math.sin(-b.a);
  const arm = [c * (sx - b.x) - s * (sy - b.y), s * (sx - b.x) + c * (sy - b.y)];
  // Where on the panel it was taken, as a share of its size: it may still be drawing together.
  const share = [arm[0] / b.w, arm[1] / b.h];
  let [px, py, pt] = [sx, sy, performance.now()];
  let gone = 0;
  const seat = () => {
    arm[0] = share[0] * b.w;
    arm[1] = share[1] * b.h;
    b.x = px - (Math.cos(b.a) * arm[0] - Math.sin(b.a) * arm[1]);
    b.y = py - (Math.sin(b.a) * arm[0] + Math.cos(b.a) * arm[1]);
  };
  b.seat = seat;
  const follow = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    e.preventDefault();
    const now = performance.now();
    const dt = Math.max(4, now - pt) / 1000;
    b.vx = b.vx * 0.5 + ((e.clientX - px) / dt) * 0.5;
    b.vy = b.vy * 0.5 + ((e.clientY - py) / dt) * 0.5;
    gone += Math.abs(e.clientX - px) + Math.abs(e.clientY - py);
    [px, py, pt] = [e.clientX, e.clientY, now];
    // It hangs from the hand: heavier on one side, it swings that way, and trails when it is pulled.
    const swing = Math.max(-0.22, Math.min(0.22, (-arm[0] / b.w) * 0.12 + b.vx * 0.00008));
    b.a += (swing - Math.atan2(Math.sin(b.a), Math.cos(b.a))) * 0.18;
    seat();
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    removeEventListener('pointermove', follow);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
    el.classList.remove('is-held');
    b.held = false;
    b.seat = undefined;
    if (performance.now() - pt > 90) b.vx = b.vy = 0;
    b.vx = Math.max(-3800, Math.min(3800, b.vx));
    b.vy = Math.max(-3800, Math.min(3800, b.vy));
    b.va = Math.max(-5, Math.min(5, (b.vx * arm[1] - b.vy * arm[0]) / -(b.w * b.w * 0.35)));
    if (gone < 5 && b.folded) fold(b, false);
    else if (b.folded) b.landed = 0;
    wake(world);
    rouse();
  };
  addEventListener('pointermove', follow, { passive: false });
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
}

export function mountLoose(): void {
  layer = document.createElement('div');
  layer.className = 'loose';
  layer.setAttribute('role', 'region');
  layer.setAttribute('aria-label', 'Loose panels');
  document.body.append(layer);
  room();

  world.hit = (b, speed) => {
    const el = (b as Loose).el;
    if (speed > 420 && !calm()) el.animate([{ boxShadow: '0 0 0 1px var(--accent)' }, {}], { duration: 260 });
  };

  const barOf = (e: Event): HTMLElement | null => {
    const t = e.target as HTMLElement | null;
    if (!t?.closest || t.closest('button, a, input, select, textarea')) return null;
    return t.closest<HTMLElement>('.pane-bar')?.closest<HTMLElement>('[data-panel]') ?? null;
  };
  addEventListener('pointerdown', (e) => {
    const el = barOf(e);
    if (!el || e.button) return;
    if (e.pointerType !== 'touch') {
      e.preventDefault();
      const [x, y] = [e.clientX, e.clientY];
      if (loose.has(el)) return grab(el, e.pointerId, x, y);
      // It comes off the page only when it is really pulled.
      const pull = (m: PointerEvent) => {
        if (Math.hypot(m.clientX - x, m.clientY - y) < 6) return;
        stop();
        grab(el, e.pointerId, x, y);
      };
      const stop = () => {
        removeEventListener('pointermove', pull);
        removeEventListener('pointerup', stop);
      };
      addEventListener('pointermove', pull);
      addEventListener('pointerup', stop);
      return;
    }
    // Touch: hold for a moment, then drag, so that a swipe still scrolls the page.
    const [x, y] = [e.clientX, e.clientY];
    const stop = () => {
      clearTimeout(timer);
      removeEventListener('pointermove', drift);
      removeEventListener('pointerup', tap);
      removeEventListener('pointercancel', stop);
    };
    const drift = (m: PointerEvent) => Math.hypot(m.clientX - x, m.clientY - y) > 9 && stop();
    const tap = () => {
      stop();
      const b = loose.get(el);
      if (b?.folded) fold(b, false);
    };
    const take = () => {
      stop();
      navigator.vibrate?.(10);
      grab(el, e.pointerId, x, y);
    };
    const timer = setTimeout(take, loose.has(el) ? 60 : 260);
    addEventListener('pointermove', drift);
    addEventListener('pointerup', tap);
    addEventListener('pointercancel', stop);
  });
  // A held panel must not scroll the page under a finger.
  addEventListener('touchmove', (e) => document.querySelector('.is-held') && e.preventDefault(), { passive: false });

  addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest?.<HTMLElement>('[data-fold], [data-loose], [data-home]');
    const el = t?.closest<HTMLElement>('[data-panel]');
    if (!t || !el) return;
    const b = loose.get(el);
    if (t.hasAttribute('data-home') && b) {
      home(b);
      el.querySelector<HTMLElement>('[data-loose]')?.focus({ preventScroll: true });
    }
    else if (t.hasAttribute('data-loose')) {
      // The keyboard's way to let a panel go: it drops where it hangs.
      if (!b) {
        detach(el).va = 0.6;
        el.querySelector<HTMLElement>('[data-home]')?.focus({ preventScroll: true });
        rouse();
      }
    } else if (t.hasAttribute('data-fold') && b) {
      fold(b, !b.folded);
      if (!b.folded) el.dataset.keep = 'true';
      else delete el.dataset.keep;
    }
  });
  addEventListener('dblclick', (e) => {
    const el = barOf(e);
    const b = el && loose.get(el);
    if (b) home(b);
  });
  // Reading on folds whatever was left lying open, so that it never covers the text.
  let from = scrollY;
  addEventListener(
    'scroll',
    () => {
      if (loose.size) near();
      if (Math.abs(scrollY - from) < innerHeight * 0.3) return;
      from = scrollY;
      for (const b of loose.values()) if (!b.folded && !b.held && b.el.dataset.keep !== 'true') fold(b, true);
    },
    { passive: true },
  );
  addEventListener('resize', () => {
    wake(world);
    rouse();
  });
}
