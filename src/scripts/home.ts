// The home page: starts the 3D block when the page is ready for it, tells it how far down the
// visitor is, and lets the beds of the headline give under the pointer.
import { calm } from '../fx/theme';
import type { BlockScene } from '../fx/scene';

const stand = document.querySelector<HTMLElement>('.stand');
const canvas = document.querySelector<HTMLCanvasElement>('[data-block]');
const levels = [...document.querySelectorAll<HTMLElement>('[data-level]')];
let scene: BlockScene | null = null;

const depth = () => {
  if (!scene) return;
  // The level whose heading has passed the middle of the screen is the one we stand on.
  const line = innerHeight * 0.62;
  let d = 0;
  levels.forEach((l, i) => {
    if (!i) return;
    const top = l.getBoundingClientRect().top;
    d += Math.min(1, Math.max(0, (line - top) / (innerHeight * 0.4) + 0.4));
  });
  scene.setDepth(d);
  stand!.toggleAttribute('data-deep', d > 0.2);
};

function strong(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if ((nav.deviceMemory ?? 8) < 4 || (nav.hardwareConcurrency ?? 8) < 4 || nav.connection?.saveData) return false;
  const gl = document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return !!gl;
}

function start(): void {
  if (!stand || !canvas || !strong()) return;
  const io = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      import('../fx/scene')
        .then((m) => m.createScene(canvas, stand))
        .then((s) => {
          scene = s;
          stand.dataset.live = '';
          depth();
        })
        .catch((e: Error) => console.info('3D block: the still picture stays,', e.message));
    },
    { rootMargin: '200px' },
  );
  io.observe(stand);
}
canvas?.addEventListener('pointerdown', () => (stand!.dataset.used = ''), { once: true });
addEventListener('scroll', depth, { passive: true });

// Text and download first: the scene waits for the load event and an idle moment.
const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(start, { timeout: 2500 }) : setTimeout(start, 400));
if (document.readyState === 'complete') idle();
else addEventListener('load', idle, { once: true });

// Pressure: the bed under the pointer swells and its word narrows, the others are squeezed flat
// and wide. The sum of their heights stays the same, so nothing below moves.
const title = document.querySelector<HTMLElement>('h1');
const bands = [...document.querySelectorAll<HTMLElement>('[data-band]')];
if (title && bands.length === 4 && !calm() && matchMedia('(hover: hover)').matches) {
  // Advance of each word per em at width 50 and per width unit, measured from Anybody at 900.
  const AT50 = [1.3, 1.69, 1.39, 3.08];
  const STEP = [0.0256, 0.0299, 0.0271, 0.0598];
  let rest: { h: number; f: number }[] = [];
  let measure = 0;
  let now = [1, 1, 1, 1];
  let goal = [1, 1, 1, 1];
  let frame = 0;
  const surface = () => document.documentElement.dataset.theme !== 'bedrock';
  const reset = () => {
    bands.forEach((b) => {
      b.style.height = '';
      const w = b.firstElementChild as HTMLElement;
      w.style.fontSize = w.style.fontStretch = '';
    });
    rest = [];
    now = [1, 1, 1, 1];
  };
  const read = () => {
    rest = bands.map((b) => ({ h: b.offsetHeight, f: parseFloat(getComputedStyle(b.firstElementChild!).fontSize) }));
    const w = parseFloat(getComputedStyle(bands[0].firstElementChild!).fontStretch);
    measure = rest[0].f * (AT50[0] + STEP[0] * (w - 50));
  };
  const step = () => {
    frame = 0;
    if (!surface()) return reset();
    if (!rest.length) read();
    let moving = false;
    now = now.map((n, i) => {
      const d = goal[i] - n;
      if (Math.abs(d) > 0.002) moving = true;
      return n + d * 0.16;
    });
    const total = rest.reduce((a, r) => a + r.h, 0);
    const sum = rest.reduce((a, r, i) => a + r.h * now[i], 0);
    bands.forEach((b, i) => {
      const h = (rest[i].h * now[i] * total) / sum;
      const f = (rest[i].f * h) / rest[i].h;
      const w = Math.max(50, Math.min(150, 50 + (measure / f - AT50[i]) / STEP[i]));
      const word = b.firstElementChild as HTMLElement;
      b.style.height = `${h}px`;
      word.style.fontSize = `${f}px`;
      word.style.fontStretch = `${w}%`;
    });
    document.querySelector('.rock')?.dispatchEvent(new Event('bands'));
    if (moving) frame = requestAnimationFrame(step);
    else if (goal.every((g) => g === 1)) reset();
  };
  const go = (g: number[]) => {
    goal = g;
    if (!frame) frame = requestAnimationFrame(step);
  };
  bands.forEach((b, i) => b.addEventListener('pointerenter', () => go(goal.map((_, j) => (j === i ? 1.3 : 0.9)))));
  title.addEventListener('pointerleave', () => go([1, 1, 1, 1]));
  addEventListener('resize', reset);
  document.addEventListener('themechange', reset);
}
