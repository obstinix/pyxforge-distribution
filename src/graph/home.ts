// The graph on the home page: behind the first screen, then behind the four parts of the work.
import { $, $$, theme } from '../ui/env';
import { machine } from '../panels/machine';
import type { Box, Pose, Room, Scene, WindowPicture } from './scene';
import type { Group } from './types';

const host = $('[data-graph-home]')!;
const hang = $('.hang', host)!;
// The terminal in the two pictures of the window, measured in their pixels: see DEVELOPMENT.md.
const picture = (w: number, h: number, x: number, y: number, rows: number, right: number, blank: number): WindowPicture => ({ term: [x / w, y / h, 16.8 / w, 41.6 / h], rows: [rows, right / w, blank / h] });
/** What each part of the work is mainly done by. */
const MAIN = { edit: 'internal/textbuf', build: 'internal/build', boot: 'internal/qemu', debug: 'internal/gdb' };
const PICTURES = { wide: picture(1680, 880, 134, 565, 4, 1290, 790), narrow: picture(910, 476, 26, 422, 1, 900, 466) };

/** The place of the window on the canvas: now, or as it is at the top of the page. */
function hangBox(top = false): Box | null {
  const [r, c] = [hang.getBoundingClientRect(), $('canvas', host)!.getBoundingClientRect()];
  return r.width ? { x: r.left - c.left, y: top ? r.top + scrollY - $('.bar')!.offsetHeight : r.top - c.top, w: r.width, h: r.height } : null;
}

async function start(): Promise<void> {
  const { graph, View } = await import('./view');
  const wide = () => innerWidth >= 960;
  const rem = (n: number) => n * parseFloat(getComputedStyle(document.documentElement).fontSize);
  // The first screen is about one way through: from the settings to a build, a machine and a debugger.
  const path = new Set(['internal/toolchain', 'internal/build', 'internal/qemu', 'internal/gdb', 'internal/config'].map((p) => graph.nodes.findIndex((n) => n.path === p)));
  const verbs = ([['internal/build', 0.88], ['internal/qemu', 1], ['internal/gdb', 0.88]] as const).map(([p, k]) => ({ node: graph.nodes.findIndex((n) => n.path === p), k }));
  const of = (g: Group) => new Set(graph.nodes.flatMap((n, i) => (n.group === g ? [i] : [])));
  const best = (scene: Scene, some: Set<number>, room: Room, pitch: number, yaws: number[]) => yaws.map((y) => scene.poseAll(y, pitch, room, some)).reduce((a, b) => (b.far < a.far ? b : a));
  const stage = () => $('.stage', host)!;
  const start: Pose = { at: [12, -1, 8], yaw: 0.2, pitch: 0.05, far: 94 };
  const hero = (scene?: Scene): Pose => {
    if (!scene) return start;
    const [w, h] = [stage().clientWidth, stage().clientHeight];
    const box = hangBox(true);
    // Above the window, right of the words; on a phone all around it.
    const room = wide() ? { left: w * 0.535, right: w * 0.05, top: 46, bottom: box ? h - box.y + 26 : h * 0.4 } : { left: 0, right: 0, top: 10, bottom: h * 0.5 };
    return best(scene, path, room, wide() ? 0.1 : 0.2, wide() ? [0.2, -0.1, 0.5] : [0.25, 0.7]);
  };
  // On a small screen the part's own packages stand above its words.
  const part = (g: Group, yaw: number, pitch: number, far: number, side: number) => (scene: Scene) => {
    if (!wide()) return best(scene, of(g), { left: 18, right: 18, top: 40, bottom: stage().clientHeight * 0.52 }, 0.16, [yaw, yaw + 0.6, yaw - 0.6, yaw + 1.2]);
    // Beside the words of the part, all of its packages, whole.
    const taken = $('.part-text', host)!.offsetWidth + (stage().clientWidth - $('.part-text', host)!.parentElement!.clientWidth) / 2 + rem(4.5);
    const room = { left: side < 0 ? taken : 30, right: side < 0 ? 30 : taken, top: 56, bottom: 34 };
    const p = best(scene, of(g), room, pitch, [yaw, yaw + 0.5, yaw - 0.5]);
    return { ...p, far: Math.max(p.far * 1.06, far * 0.8) };
  };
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
    held: (scene) => {
      const c = $('canvas', host)!.getBoundingClientRect();
      const window = wide() && (host.dataset.at ?? 'hero') === 'hero' ? hangBox() : null;
      // The page shows its own picture of the window until the graph's is there, in the same place.
      host.classList.toggle('has-window', wide() && scene.windowThere);
      const at = host.dataset.at ?? 'hero';
      if (at !== 'hero' && innerWidth < 600) {
        // On a phone the part's main package rides on the card with its words.
        const card = $(`#${at} .part-text`, host)!.getBoundingClientRect();
        const w = Math.min(230, innerWidth * 0.6);
        const node = graph.nodes.findIndex((n) => n.path === MAIN[at as keyof typeof MAIN]);
        const lean = ((graph.nodes[node].files.length - 1) / 2) * 0.087 * 0.62;
        return { window: null, front: [{ node, box: { x: (innerWidth - w) / 2, y: card.top - c.top - 26 - w * (0.4525 + lean) - w / 2, w, h: w } }] };
      }
      if (at !== 'hero') return null;
      if (window && window.y + window.h < 0) return null;
      // The three the headline names, side by side over the window, or over the headline on a tablet: as
      // large as there is room for. In a stack each sheet is a little lower and more to the left.
      const text = $('.hero-text', host)!.getBoundingClientRect();
      const [x0, x1, foot, high] = window ? [window.x, window.x + window.w, window.y - 22, hangBox(true)!.y - 22] : [text.left - c.left, text.right - c.left, text.top - c.top - 26, text.top + scrollY - $('.bar')!.offsetHeight - 26];
      const lean = (node: number) => ((graph.nodes[node].files.length - 1) / 2) * (0.62 / 7.13) * 0.62;
      const wideness = verbs.reduce((sum, { node, k }) => sum + k * (1 + 2 * lean(node)), 0);
      const size = Math.min(((x1 - x0) * (window ? 0.9 : 1)) / wideness, (high - 44) / 1.22);
      if (size < 80) return { window, front: [] };
      const gap = (x1 - x0 - wideness * size) / 2;
      let x = x0;
      const front = verbs.map(({ node, k }) => {
        const w = size * k;
        const all = w * (1 + 2 * lean(node));
        const box = { x: x + all / 2 - w / 2, y: foot - w * (0.4525 + lean(node)) - w / 2, w, h: w };
        x += all + gap;
        return { node, box };
      });
      return { window, front };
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
    if (!wide() || have.has(t + size)) return;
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
  document.addEventListener('try:close', () => ((view.scene.aside = false), view.wake()));
  document.addEventListener('try:boot', () => {
    view.scene.aside = true;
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
