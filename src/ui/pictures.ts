// Screenshots arrive as characters and sharpen into the picture; under the pointer they turn back.
// Large type does the same once, when it is first seen.
import { cells, type Cells, type Picture } from '../gl/cells';
import { $$, calm, theme, touch } from './env';

const overlay = (host: HTMLElement): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.setAttribute('aria-hidden', 'true');
  c.dataset.noSnapshot = '';
  const k = Math.min(1.5, devicePixelRatio || 1);
  c.width = Math.round(host.clientWidth * k);
  c.height = Math.round(host.clientHeight * k);
  host.append(c);
  return c;
};

function picture(host: HTMLElement): void {
  let gl: Cells;
  let raf = 0;
  let canvas: HTMLCanvasElement | null = null;
  let pic: Picture | null = null;
  let show = 0;
  let goal = 0;
  let radius = 0;
  let near = false;
  let at: [number, number] = [0, 0];
  let last = 0;
  let of: HTMLImageElement | null = null;
  const shown = () => $$<HTMLImageElement>('img', host).find((i) => i.classList.contains(`in-${theme()}`) || !i.className.includes('in-'))!;
  const start = async () => {
    // The renderer is made for the first picture that is really seen.
    const made = await cells();
    if (!made) return;
    gl = made;
    const img = shown();
    if (!img.complete || !img.naturalWidth) await img.decode().catch(() => {});
    if (!img.naturalWidth || !host.clientWidth) return;
    if (!canvas) canvas = overlay(host);
    if (of !== img) {
      if (pic) gl.drop(pic);
      pic = gl.picture(img, img.naturalWidth, img.naturalHeight);
      of = img;
    }
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  };
  const tick = (now: number) => {
    raf = 0;
    if (!canvas || !pic) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    show = Math.min(goal, show + dt / 1.15);
    radius += ((near ? 92 : 0) - radius) * (1 - Math.exp(-dt * 9));
    gl.draw(canvas, pic, { show, time: now / 1000, cell: Math.max(9, host.clientWidth / 92), pointer: radius > 2 ? [at[0], at[1], radius] : undefined });
    if (show < 1 || near || radius > 2) raf = requestAnimationFrame(tick);
    else {
      canvas.remove();
      canvas = null;
      if (pic) gl.drop(pic);
      pic = of = null;
    }
  };
  const seen = new IntersectionObserver(
    (list) => {
      if (!list.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      goal = 1;
      void start();
    },
    { threshold: 0.25 },
  );
  seen.observe(host);
  if (touch()) return;
  host.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    at = [e.clientX - r.left, e.clientY - r.top];
    if (!near && show >= 1) {
      near = true;
      void start();
    }
  });
  host.addEventListener('pointerleave', () => (near = false));
}

/** Draws a heading's own letters, as they are on the page, into a picture. */
function lettering(el: HTMLElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const k = Math.min(2, devicePixelRatio || 1);
  c.width = el.clientWidth * k;
  c.height = el.clientHeight * k;
  const g = c.getContext('2d')!;
  g.scale(k, k);
  const st = getComputedStyle(el);
  g.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
  (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = st.letterSpacing;
  g.fillStyle = st.color;
  g.textBaseline = 'alphabetic';
  const box = el.getBoundingClientRect();
  const m = g.measureText('Hx');
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walk.nextNode()) {
    const n = walk.currentNode as Text;
    // Word by word: where a line breaks is the browser's decision.
    for (const w of n.data.matchAll(/\S+/g)) {
      range.setStart(n, w.index);
      range.setEnd(n, w.index + w[0].length);
      const r = range.getBoundingClientRect();
      const base = r.top - box.top + (r.height - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
      g.fillText(w[0], r.left - box.left, base);
    }
  }
  return c;
}

async function heading(el: HTMLElement, gl: Cells): Promise<void> {
  await document.fonts.ready;
  const src = lettering(el);
  const pic = gl.picture(src, src.width, src.height);
  const c = overlay(el);
  c.className = 'type-fx';
  el.classList.add('is-forming');
  const begun = performance.now();
  const size = Math.max(6, parseFloat(getComputedStyle(el).fontSize) / 7.5);
  const tick = (now: number) => {
    const t = Math.min(1, (now - begun) / 1000);
    gl.draw(c, pic, { show: 0.12 + t * 0.88, time: now / 1000, cell: size, type: true });
    el.style.setProperty('--formed', String(Math.max(0, (t - 0.55) / 0.45)));
    if (t < 1) return void requestAnimationFrame(tick);
    c.remove();
    gl.drop(pic);
    el.classList.remove('is-forming');
    el.style.removeProperty('--formed');
  };
  requestAnimationFrame(tick);
}

export function mountPictures(): void {
  if (calm()) return;
  $$('[data-chars-pic]').forEach(picture);
  const seen = new IntersectionObserver(
    (list) =>
      list.forEach((e) => {
        if (!e.isIntersecting) return;
        seen.unobserve(e.target);
        void cells().then((gl) => gl && heading(e.target as HTMLElement, gl));
      }),
    { threshold: 0.6 },
  );
  // Type that is already being read when this runs is left alone.
  $$('[data-chars-type]')
    .filter((t) => t.getBoundingClientRect().top > innerHeight * 0.85)
    .forEach((t) => seen.observe(t));
}
