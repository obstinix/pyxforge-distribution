// The graph on the home page: behind the first screen, then behind the four parts of the work.
import { $, $$, theme } from '../ui/env';
import type { WindowPicture } from './scene';
import type { Group } from './types';

const host = $('[data-graph-home]')!;
const hang = $('.hang', host)!;
// The terminal in the two pictures of the window, measured in their pixels: see DEVELOPMENT.md.
const picture = (w: number, h: number, x: number, y: number, rows: number, right: number, blank: number): WindowPicture => ({ term: [x / w, y / h, 16.8 / w, 41.6 / h], rows: [rows, right / w, blank / h] });
const PICTURES = { wide: picture(1680, 1060, 134, 729, 5, 1290, 960), narrow: picture(894, 684, 26, 489, 4, 890, 672) };

async function start(): Promise<void> {
  const { graph, View, poseOf } = await import('./view');
  const wide = () => innerWidth >= 960;
  const rem = (n: number) => n * parseFloat(getComputedStyle(document.documentElement).fontSize);
  const poses: Record<string, () => ReturnType<typeof poseOf>> = {
    hero: () => (wide() ? { at: [12, -1, 8], yaw: 0.2, pitch: 0.05, far: 94, shift: [-0.36, -0.02] } : { at: [6, -4, 6], yaw: 0.25, pitch: 0.12, far: 112, shift: [0, -0.62] }),
    edit: () => poseOf('edit', -0.55, 0.14, wide() ? 58 : 74, wide() ? [-0.42, 0] : [0, -0.5]),
    build: () => poseOf('build', 0.35, 0.2, wide() ? 46 : 60, wide() ? [0.42, 0] : [0, -0.5]),
    boot: () => poseOf('boot', 0.75, 0.08, wide() ? 60 : 76, wide() ? [-0.42, 0] : [0, -0.5]),
    debug: () => poseOf('debug', 1.0, 0.16, wide() ? 44 : 60, wide() ? [0.42, 0] : [0, -0.5]),
  };
  const view = await View.mount(host, {
    pose: poses.hero,
    stops: $$('[data-stop]', host).map((el) => ({ el, pose: poses[el.dataset.stop!], group: el.dataset.stop === 'hero' ? null : (el.dataset.stop as Group) })),
    panel: $<HTMLElement>('[data-package]', host) ?? undefined,
    window: () => {
      const [r, c] = [hang.getBoundingClientRect(), $('canvas', host)!.getBoundingClientRect()];
      const at = scrollY; // the hero scrolls, the canvas is held: where they are at the top of the page
      return r.width ? { x: r.left - c.left, y: r.top + at - $('.bar')!.offsetHeight, w: r.width, h: r.height } : null;
    },
    onScreen: () => $('.whole')!.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }),
    room: () => (wide() ? { left: 24, right: rem(26), top: 40, bottom: 70 } : { left: 8, right: 8, top: 60, bottom: $('.stage', host)!.clientHeight * 0.6 }),
    onStop: (g) => (host.dataset.at = g ?? 'hero'),
    onChoose: (i) => host.classList.toggle('has-package', i >= 0),
  });
  if (!view) return void host.classList.add('is-still');
  // The window's picture, in the design that is shown now; the other one when it is asked for.
  const have = new Set<string>();
  const show = async () => {
    const [t, size] = [theme(), wide() ? 'wide' : 'narrow'] as const;
    if (have.has(t + size)) return;
    have.clear();
    have.add(t + size);
    const img = new Image();
    img.src = hang.dataset[`${t}${size === 'wide' ? 'Wide' : 'Narrow'}`]!;
    await img.decode().catch(() => {});
    if (!img.naturalWidth) return;
    view.scene.picture(t === 'source' ? 0 : 1, img, PICTURES[size]);
    view.wake();
  };
  void show();
  document.addEventListener('themechange', () => void show());
  matchMedia('(min-width: 960px)').addEventListener('change', () => void show());
  // At rest the first screen shows one way through: build, boot, debug, and the tools they share.
  view.scene.path = new Set(['internal/toolchain', 'internal/build', 'internal/qemu', 'internal/gdb', 'internal/config', 'internal/listing'].map((p) => graph.nodes.findIndex((n) => n.path === p)));
  document.addEventListener('gravity', (e) => view.drop((e as CustomEvent<boolean>).detail));
  (window as unknown as { graph?: unknown }).graph = view;
}
// After the text and the download are there.
const go = () => ('requestIdleCallback' in window ? requestIdleCallback(() => void start(), { timeout: 900 }) : setTimeout(() => void start(), 200));
if (document.readyState === 'complete') go();
else addEventListener('load', go);
