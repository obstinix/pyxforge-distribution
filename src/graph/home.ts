// The graph on the home page: behind the first screen, then behind the four parts of the work.
import { $, $$, theme } from '../ui/env';
import { machine } from '../panels/machine';
import type { Pose, Room, Scene, WindowPicture } from './scene';
import type { Group } from './types';

const host = $('[data-graph-home]')!;
const hang = $('.hang', host)!;
// The terminal in the two pictures of the window, measured in their pixels: see DEVELOPMENT.md.
const picture = (w: number, h: number, x: number, y: number, rows: number, right: number, blank: number): WindowPicture => ({ term: [x / w, y / h, 16.8 / w, 41.6 / h], rows: [rows, right / w, blank / h] });
const PICTURES = { wide: picture(1680, 880, 134, 565, 4, 1290, 790), narrow: picture(894, 566, 26, 492, 1, 880, 550) };

/** The place of the window on the canvas, as it is at the top of the page. */
function hangBox(): { x: number; y: number; w: number; h: number } | null {
  const [r, c] = [hang.getBoundingClientRect(), $('canvas', host)!.getBoundingClientRect()];
  // The hero scrolls and the canvas is held, so its height on the page counts.
  return r.width ? { x: r.left - c.left, y: r.top + scrollY - $('.bar')!.offsetHeight, w: r.width, h: r.height } : null;
}

async function start(): Promise<void> {
  const { graph, View, poseOf } = await import('./view');
  const wide = () => innerWidth >= 960;
  const rem = (n: number) => n * parseFloat(getComputedStyle(document.documentElement).fontSize);
  // The first screen is about one way through: from the settings to a build, a machine and a debugger.
  const path = new Set(['internal/toolchain', 'internal/build', 'internal/qemu', 'internal/gdb', 'internal/config'].map((p) => graph.nodes.findIndex((n) => n.path === p)));
  const of = (g: Group) => new Set(graph.nodes.flatMap((n, i) => (n.group === g ? [i] : [])));
  const best = (scene: Scene, some: Set<number>, room: Room, pitch: number, yaws: number[]) => yaws.map((y) => scene.poseAll(y, pitch, room, some)).reduce((a, b) => (b.far < a.far ? b : a));
  const stage = () => $('.stage', host)!;
  const start: Pose = { at: [12, -1, 8], yaw: 0.2, pitch: 0.05, far: 94 };
  const hero = (scene?: Scene): Pose => {
    if (!scene) return start;
    const [w, h] = [stage().clientWidth, stage().clientHeight];
    const box = hangBox();
    // Above the window, right of the words; on a phone all around it.
    const room = wide() ? { left: w * 0.535, right: w * 0.05, top: 46, bottom: box ? h - box.y + 26 : h * 0.4 } : { left: 0, right: 0, top: 10, bottom: h - (box ? box.y + box.h : h * 0.5) - 30 };
    return best(scene, path, room, wide() ? 0.1 : 0.2, wide() ? [0.2, -0.1, 0.5] : [0.25, 0.7]);
  };
  // On a small screen the part's own packages stand above its words.
  const part = (g: Group, yaw: number, pitch: number, far: number, side: number) => (scene: Scene) =>
    wide() ? poseOf(g, yaw, pitch, far, [side, 0]) : best(scene, of(g), { left: 18, right: 18, top: 40, bottom: stage().clientHeight * 0.52 }, 0.16, [yaw, yaw + 0.6, yaw - 0.6, yaw + 1.2]);
  const poses: Record<string, (scene: Scene) => Pose> = {
    hero,
    edit: part('edit', -0.55, 0.14, 58, -0.42),
    build: part('build', 0.35, 0.2, 46, 0.42),
    boot: part('boot', 0.75, 0.08, 60, -0.42),
    debug: part('debug', 1.0, 0.16, 44, 0.42),
  };
  const view = await View.mount(host, {
    pose: hero,
    cover: $<HTMLElement>('.bench', host)!,
    stops: $$('[data-stop]', host).map((el) => ({ el, pose: poses[el.dataset.stop!], group: el.dataset.stop === 'hero' ? null : (el.dataset.stop as Group) })),
    panel: $<HTMLElement>('[data-package]', host) ?? undefined,
    window: hangBox,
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
  view.scene.path = path;
  // Once somebody boots their own message the window prints it: what the machine of this page puts on
  // its serial port, as it does.
  let mine = false;
  document.addEventListener('try:boot', () => {
    if (mine) return;
    mine = true;
    machine.listen(({ cpu, running }) => {
      view.scene.print(cpu.serial, running);
      view.wake();
    });
  });
  document.addEventListener('gravity', (e) => view.drop((e as CustomEvent<boolean>).detail));
  (window as unknown as { graph?: unknown }).graph = view;
}
// After the text and the download are there.
const go = () => ('requestIdleCallback' in window ? requestIdleCallback(() => void start(), { timeout: 900 }) : setTimeout(() => void start(), 200));
if (document.readyState === 'complete') go();
else addEventListener('load', go);
