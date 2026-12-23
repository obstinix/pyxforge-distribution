// What every page runs. Content and links work without any of it.
import { initDrawer } from './drawer';
import { initCopy } from './copy';
import { initZoom } from './zoom';
import { initGrain } from '../fx/grain';
import { fadeTo, themeNow } from '../fx/theme';

document.querySelectorAll<HTMLElement>('[data-copy]').forEach((b) => (b.hidden = false));
document.querySelectorAll('[data-swap]').forEach((b) => b.addEventListener('click', () => void fadeTo(themeNow() === 'surface' ? 'bedrock' : 'surface')));
initDrawer();
initCopy();
initZoom();
initGrain();

// Character canvases and the slab start when they come near the screen.
const near = (el: Element, run: () => void) => {
  const io = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      run();
    },
    { rootMargin: '400px' },
  );
  io.observe(el);
};
document.querySelectorAll<HTMLCanvasElement>('canvas[data-ascii]').forEach((c) => near(c, () => void import('../fx/fields').then((m) => m.start(c))));
const slab = document.querySelector<HTMLButtonElement>('[data-slab]');
const status = document.querySelector<HTMLElement>('[data-shatter-status]');
if (slab && status) near(slab, () => void import('../fx/shatter').then((m) => m.initShatter(slab, status)));
