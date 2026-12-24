// Windows with weight. A window is taken by its title tab: it lifts, tilts and hangs from the hand. Let go, it
// falls to the foot of the screen, hits what lies there, straightens itself and stays: open, and as usable as
// at its place. A double click on the tab, or Escape, sends it back, and so does scrolling away from the desk.
import { calm, say } from '../ui/env';
import { Spring } from '../ui/spring';
import { step, touch, wake, type Box, type World } from './bodies';

/** How far a loose window stays from the edges of the screen. */
const EDGE = 8;
/** Under the bar: a tab that is higher could not be taken any more. */
const TOP = 76;
/** How long a finger rests on a tab before it takes the window: a swipe scrolls the page. */
const HOLD = 200;
const FASTEST = 4200;

interface Win extends Box {
  el: HTMLElement;
  tab: HTMLElement;
  /** Its place on the desk, which stays empty while it is away. */
  slot: HTMLElement;
  /** How high it is at its place. */
  tall: number;
  /** home: at its place. held: in a hand. loose: falling, or lying. back: on its way home. */
  is: 'home' | 'held' | 'loose' | 'back';
  /** Seconds since it first touched something, once it has been let go: then it may straighten itself. */
  landed: number;
  /** Windows it lies in front of, or behind. */
  past: Set<Box>;
  /** Where the hand has it, from its middle. */
  arm: [number, number];
  hand: { x: number; y: number; vx: number; vy: number; at: number };
  home: { x: Spring; y: Spring; a: Spring };
}

export interface Desk {
  /** Lets a window fall from where it is. */
  drop: (el: HTMLElement) => void;
  /** Sends a window to its place. */
  back: (el: HTMLElement) => void;
  /** Puts a window before the others. */
  front: (el: HTMLElement) => void;
}

const straight = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const within = (v: number, most: number) => Math.max(-most, Math.min(most, v));

/** @param hit something fell on something, hard enough to notice: where, and how fast */
export function mountLoose(desk: HTMLElement, hit: (x: number, y: number, speed: number) => void): Desk {
  const spring = (near: number) => new Spring(0, 13, 0.88, near);
  const wins: Win[] = [...desk.querySelectorAll<HTMLElement>('[data-win]')].map((el) => ({ el, tab: el.querySelector<HTMLElement>('[data-tab]')!, slot: el.parentElement!, tall: 0, is: 'home', landed: 0, past: new Set(), arm: [0, 0], hand: { x: 0, y: 0, vx: 0, vy: 0, at: 0 }, home: { x: spring(0.4), y: spring(0.4), a: spring(0.002) }, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, w: 0, h: 0 }));
  const world: World = { boxes: [], gravity: [0, 2700], left: EDGE, right: 0, floor: 0, past: (a, b) => !!(a.held || b.held) || (a as Win).past.has(b), hit: (_, speed, x, y) => hit(x, y, speed) };
  const root = document.documentElement;
  const name = (w: Win) => `The ${w.tab.textContent!.trim().toLowerCase()}`;
  /** The windows from the one at the back to the one in front. */
  let pile = [...wins];
  let raf = 0;
  let last = 0;
  let near = true;

  /** The foot of the screen: above the keyboard of a phone, if it is there. */
  const room = () => {
    const v = visualViewport;
    world.right = root.clientWidth - EDGE;
    world.floor = Math.floor((v && v.scale === 1 ? v.offsetTop + v.height : innerHeight) - EDGE);
  };
  /** No window is higher than the room under the bar. */
  const high = (w: Win) => Math.round(Math.min(w.tall, Math.max(140, world.floor - TOP)));
  const place = (w: Win) => {
    const still = w.is === 'loose' && !!w.asleep;
    const [x, y] = [w.x - w.w / 2, w.y - w.h / 2];
    // At rest it lies on whole pixels of the display, or its text would be soft.
    const whole = (v: number) => Math.round(v * devicePixelRatio) / devicePixelRatio;
    w.el.style.transform = still ? `translate(${whole(x)}px, ${whole(Math.min(y, world.floor - w.h))}px)` : `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${w.a.toFixed(4)}rad)`;
    w.el.classList.toggle('is-still', still);
  };
  const raise = (w: Win) => {
    pile = [...pile.filter((o) => o !== w), w];
    pile.forEach((o, i) => (o.slot.style.zIndex = String(i + 1)));
  };
  const front = (w: Win) => {
    raise(w);
    for (const o of wins) o.el.classList.toggle('is-front', o === w);
  };
  const count = () => root.classList.toggle('has-loose', wins.some((w) => w.is !== 'home'));

  /** Takes a window off the page, where it is. */
  const lift = (w: Win) => {
    if (w.is === 'home') {
      const r = w.el.getBoundingClientRect();
      room();
      w.tall = r.height;
      Object.assign(w, { w: Math.round(Math.min(r.width, world.right - world.left)), h: high(w), x: r.left + r.width / 2, y: r.top + r.height / 2, a: 0, vx: 0, vy: 0, va: 0 });
      w.el.style.width = `${w.w}px`;
      w.el.style.height = `${w.h}px`;
      w.el.classList.add('is-loose');
    } else if (w.is === 'back') [w.vx, w.vy, w.va] = [w.home.x.v, w.home.y.v, w.home.a.v];
    w.asleep = w.stiff = false;
    w.landed = w.calm = 0;
    if (!world.boxes.includes(w)) world.boxes.push(w);
  };
  const settle = (w: Win) => {
    w.is = 'home';
    w.el.classList.remove('is-loose', 'is-still', 'is-held');
    for (const p of ['width', 'height', 'transform'] as const) w.el.style[p] = '';
    front(w);
    count();
  };
  const back = (w: Win) => {
    if (w.is === 'home' || w.is === 'back') return;
    w.is = 'back';
    w.held = false;
    w.el.classList.remove('is-held', 'is-still');
    world.boxes = world.boxes.filter((b) => b !== w);
    wake(world);
    if (calm()) return settle(w);
    w.home.x.jump(w.x);
    w.home.y.jump(w.y);
    w.home.a.jump(straight(w.a));
    [w.home.x.v, w.home.y.v, w.home.a.v] = [w.vx, w.vy, w.va];
    rouse();
  };
  /** The other windows that lie at the foot of the screen, or fall there. */
  const others = (w: Win) => wins.filter((o) => o !== w && o.is === 'loose');
  const pass = (a: Win, b: Win) => (a.past.add(b), b.past.add(a));
  /** A window falls onto the others. It goes past those that it covers already, and those on which it would
      reach above the screen. */
  const meet = (w: Win) => {
    for (const o of wins) w.past.delete(o), o.past.delete(w);
    for (const o of others(w)) {
      const deep = touch(w, o)?.points.some((p) => p.depth > 48);
      if (deep || (o.asleep ? o.y + o.h / 2 : world.floor) - o.h - w.h < TOP) pass(w, o);
    }
  };
  /** One that would lie on another with its middle beyond the edge slips off, and falls past it. So does one that
      finds no rest between the others. */
  const slip = (w: Win) => {
    for (const o of others(w)) if (!w.past.has(o) && (w.landed > 1.6 || (o.y > w.y && Math.abs(w.x - o.x) > o.w / 2 - 30 && (touch(o, w)?.n[1] ?? 0) < -0.7))) pass(w, o);
  };
  /** Like cards in a box, those whose tabs are lower stand in front, so that no tab is hidden. */
  const stand = () => {
    const top = (w: Win) => w.y - w.h / 2;
    const lying = others({} as Win).sort((a, b) => top(a) - top(b));
    if (lying.some((w, i) => i && pile.indexOf(w) < pile.indexOf(lying[i - 1]))) lying.forEach(raise);
  };
  /** Without movement a window is at once where it would come to lie. */
  const lay = (w: Win) => {
    w.a = w.vx = w.vy = w.va = 0;
    w.x = Math.max(world.left + w.w / 2, Math.min(world.right - w.w / 2, w.x));
    w.y = world.floor - w.h / 2;
    for (const o of others(w).sort((a, b) => b.y - a.y)) if (!w.past.has(o) && Math.abs(o.x - w.x) < (o.w + w.w) / 2 && Math.abs(o.y - w.y) < (o.h + w.h) / 2) w.y = o.y - (o.h + w.h) / 2;
    w.asleep = true;
    place(w);
    stand();
  };
  const release = (w: Win) => {
    w.held = false;
    w.landed = 0;
    w.el.classList.remove('is-held');
    if (!near) return back(w);
    w.is = 'loose';
    count();
    room();
    meet(w);
    if (calm()) return lay(w);
    wake(world);
    rouse();
  };

  const rouse = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  const tick = (now: number): void => {
    raf = 0;
    const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
    last = now;
    room();
    let busy = false;
    for (const w of wins) {
      if (w.is === 'held') {
        busy = true;
        // It hangs from the hand: its weight pulls its middle under it, and it trails when it is moved.
        const { hand, arm } = w;
        if (now - hand.at > 60) (hand.vx *= Math.exp(-dt * 14)), (hand.vy *= Math.exp(-dt * 14));
        const lean = within((-arm[0] / w.w) * 0.2 + hand.vx * 0.00016, 0.3);
        w.va += ((lean - w.a) * 62 - w.va * 6) * dt;
        w.a = calm() ? 0 : within(w.a + w.va * dt, 0.42);
        const [c, s] = [Math.cos(w.a), Math.sin(w.a)];
        w.x = hand.x - (c * arm[0] - s * arm[1]);
        w.y = hand.y - (s * arm[0] + c * arm[1]);
        w.vx = hand.vx;
        w.vy = hand.vy;
      } else if (w.is === 'loose' && !w.asleep) {
        // What has landed straightens itself, and then can no longer be turned.
        const lean = straight(w.a);
        if (w.landed || w.touches) w.landed += dt;
        if (w.touches) slip(w);
        if (w.landed && !w.stiff) {
          w.va = (w.va - lean * 95 * dt) * Math.exp(-dt * 5.5);
          if (Math.abs(lean) < 0.012 && Math.abs(w.va) < 0.5) (w.stiff = true), (w.a = w.va = 0);
        }
      } else if (w.is === 'back') {
        // Its place may move while it is on its way.
        const r = w.slot.getBoundingClientRect();
        const { x, y, a } = w.home;
        x.goal = r.left + r.width / 2;
        y.goal = r.top + r.height / 2;
        a.goal = 0;
        const moving = [x, y, a].map((s) => s.step(dt)).some(Boolean);
        [w.x, w.y, w.a] = [x.x, y.x, a.x];
        if (!moving) {
          settle(w);
          continue;
        }
        busy = true;
      }
    }
    if (step(world, dt)) busy = true;
    for (const w of wins) {
      // Nothing sleeps while it leans.
      if (w.is === 'loose' && w.asleep && straight(w.a)) (w.asleep = false), (w.landed ||= dt), (busy = true);
      if (w.is !== 'home') place(w);
    }
    if (busy) raf = requestAnimationFrame(tick);
    else stand();
  };

  const drop = (w: Win): void => {
    if (w.is === 'loose' || w.is === 'held') return;
    lift(w);
    front(w);
    // Nothing falls quite straight.
    w.vx += (Math.random() - 0.5) * 160;
    w.va += (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5);
    release(w);
    say(`${name(w)} fell to the foot of the screen. Escape brings it back.`);
  };

  // ---- hands -----------------------------------------------------------------------------------------

  for (const w of wins) {
    const { tab, el, slot } = w;
    let id = -1;
    let from = { x: 0, y: 0 };
    let timer = 0;
    let before = { x: 0, y: 0, at: 0 };
    const take = (x: number, y: number) => {
      lift(w);
      w.is = 'held';
      w.held = true;
      front(w);
      count();
      el.classList.add('is-held');
      // The point under the hand stays under the hand.
      const [c, s] = [Math.cos(w.a), Math.sin(w.a)];
      w.arm = [c * (x - w.x) + s * (y - w.y), c * (y - w.y) - s * (x - w.x)];
      w.hand = { x, y, vx: 0, vy: 0, at: performance.now() };
      // What lay on it falls.
      wake(world);
      rouse();
    };
    tab.addEventListener('pointerdown', (e) => {
      if (e.button || id >= 0) return;
      id = e.pointerId;
      from = { x: e.clientX, y: e.clientY };
      tab.setPointerCapture(id);
      if (e.pointerType === 'touch') timer = window.setTimeout(() => take(from.x, from.y), HOLD);
    });
    tab.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      if (!w.held) {
        const far = Math.hypot(e.clientX - from.x, e.clientY - from.y);
        // A finger that moves at once scrolls; a mouse takes the window.
        if (e.pointerType === 'touch') return void (far > 10 && clearTimeout(timer));
        if (far < 4) return;
        take(from.x, from.y);
      }
      const { hand } = w;
      const now = performance.now();
      const dt = Math.max(4, now - hand.at) / 1000;
      hand.vx = hand.vx * 0.55 + ((e.clientX - hand.x) / dt) * 0.45;
      hand.vy = hand.vy * 0.55 + ((e.clientY - hand.y) / dt) * 0.45;
      [hand.x, hand.y, hand.at] = [e.clientX, e.clientY, now];
    });
    // While a finger holds a window the page does not scroll.
    tab.addEventListener('touchmove', (e) => w.held && e.cancelable && e.preventDefault(), { passive: false });
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      clearTimeout(timer);
      if (w.held) {
        const { hand } = w;
        const rested = performance.now() - hand.at > 90;
        w.vx = rested ? 0 : within(hand.vx, FASTEST);
        w.vy = rested ? 0 : within(hand.vy, FASTEST);
        // Thrown by its tab, which is above its middle, it turns as well.
        w.va = within(w.va + (rested ? 0 : (w.vy * w.arm[0] - w.vx * w.arm[1]) / (w.w * w.w * 0.6)), 5);
        return release(w);
      }
      if (e.type !== 'pointerup') return;
      const now = performance.now();
      const twice = now - before.at < 400 && Math.hypot(e.clientX - before.x, e.clientY - before.y) < 14;
      before = { x: e.clientX, y: e.clientY, at: twice ? 0 : now };
      if (twice) back(w);
    };
    tab.addEventListener('pointerup', up);
    tab.addEventListener('pointercancel', up);
    tab.addEventListener('contextmenu', (e) => (e as PointerEvent).pointerType === 'touch' && e.preventDefault());
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!e.repeat) drop(w);
      } else if (e.key === 'Escape' && w.is !== 'home') {
        e.preventDefault();
        e.stopPropagation();
        id = -1;
        back(w);
        say(`${name(w)} is back at its place.`);
      }
    });
    el.addEventListener('pointerdown', () => front(w));
    el.addEventListener('focusin', () => front(w));
    // A click on its empty place calls it back too.
    slot.addEventListener('click', (e) => e.target === slot && back(w));
  }

  // Away from the desk nothing of it stays behind: when it has left the middle of the screen, or all of it.
  const all = wins[0].slot.parentElement!;
  const home = (e: IntersectionObserverEntry[]) => e.at(-1)!.isIntersecting || wins.forEach((w) => w.is !== 'held' && back(w));
  new IntersectionObserver((e) => ((near = e.at(-1)!.isIntersecting), home(e))).observe(all);
  new IntersectionObserver(home, { rootMargin: '-45% 0px' }).observe(all);
  /** The foot of the screen has moved, as when a phone shows its keyboard: what lies there moves with it. */
  const floor = () => {
    const lying = wins.filter((w) => w.is === 'loose').sort((a, b) => b.y - a.y);
    if (!lying.length) return;
    room();
    for (const w of lying) {
      const was = w.h;
      w.h = high(w);
      w.el.style.height = `${w.h}px`;
      w.y = Math.min(w.y + (was - w.h) / 2, world.floor - w.h / 2);
    }
    if (calm()) return lying.forEach(lay);
    wake(world);
    rouse();
  };
  let wide = root.clientWidth;
  addEventListener('resize', () => {
    if (root.clientWidth === wide) return floor();
    // The desk has another shape now.
    wide = root.clientWidth;
    wins.forEach(back);
  });
  visualViewport?.addEventListener('resize', floor);

  const of = (el: HTMLElement) => wins.find((w) => w.el === el)!;
  return { drop: (el) => drop(of(el)), back: (el) => back(of(el)), front: (el) => front(of(el)) };
}
