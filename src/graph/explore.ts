// Explore: the graph at its full size, with search and filters over the same list of packages.
import { $, $$, say } from '../ui/env';
import type { Pose, Scene } from './scene';

const host = $('[data-graph-explore]')!;
const items = $$('[data-node]', host);
const find = $<HTMLInputElement>('#graph-find')!;
const count = $('[data-count]', host)!;
const filters = $$('[data-filter]', host);
type V = import('./view').View;
let view: V | null = null;

function narrow(): void {
  const q = find.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const groups = new Set(filters.filter((f) => f.getAttribute('aria-pressed') === 'true').map((f) => f.dataset.filter!));
  let n = 0;
  const hits = new Set<number>();
  for (const li of items) {
    const g = li.closest<HTMLElement>('[data-group-list]')!.dataset.groupList!;
    const on = (!groups.size || groups.has(g)) && q.every((w) => li.dataset.find!.includes(w));
    li.hidden = !on;
    if (on) (n++, hits.add(Number(li.dataset.node)));
  }
  for (const s of $$('[data-group-list]', host)) s.hidden = !s.querySelector('[data-node]:not([hidden])');
  count.textContent = n ? `${n} ${n === 1 ? 'package' : 'packages'}` : 'No package matches. Try part of a path, or a word such as terminal.';
  if (view) {
    view.scene.found = q.length || groups.size ? hits : null;
    view.wake();
  }
}
find.addEventListener('input', narrow);
filters.forEach((f) =>
  f.addEventListener('click', () => {
    f.setAttribute('aria-pressed', String(f.getAttribute('aria-pressed') !== 'true'));
    narrow();
  }),
);
find.addEventListener('keydown', (e) => {
  const q = find.value.trim().toLowerCase();
  const left = items.filter((i) => !i.hidden);
  const path = (i: HTMLElement) => i.querySelector('a')!.textContent!;
  // The package of that name before one that only mentions it.
  const first = left.find((i) => path(i).split('/').at(-1) === q) ?? left.find((i) => path(i).includes(q)) ?? left[0];
  if (e.key === 'Enter' && first && view) (e.preventDefault(), view.choose(Number(first.dataset.node)));
  if (e.key === 'Escape' && find.value) ((find.value = ''), narrow());
});

// ---- the names of the eight parts -------------------------------------------------------------
// While the whole can be seen and no package is pointed at, each part has its name beside one of its
// packages: in the open where there is room, never over another name.

type Rect = [x0: number, y0: number, x1: number, y1: number];
interface Land {
  el: HTMLElement;
  /** The package it stands beside, and on which side: over, under, left, right. */
  on: number;
  side: number;
  w: number;
  h: number;
}
const lands: Land[] = $$('[data-land]', host).map((el) => ({ el, on: -1, side: 0, w: 0, h: 0 }));
const shared = (a: Rect, b: Rect) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
let shown = false;
let chosen = -Infinity; // when the places were last chosen

/** The place a package takes on the picture. */
function box(scene: Scene, i: number): { z: number; box: Rect } {
  const s = scene.project(scene.sim.pos[i]);
  const p = scene.graph.nodes[i];
  const m = p.files.length;
  const [w, h] = m > 8 ? [p.r * 0.84, p.r * 0.86] : [3.7 + 0.31 * (m - 1), 3.4 + 0.31 * (m - 1)];
  return { z: s.z, box: [s.x - w * s.px, s.y - h * s.px, s.x + w * s.px, s.y + h * s.px] };
}
function beside(b: Rect, side: number, w: number, h: number): Rect {
  const [cx, cy] = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  const [x, y] = [[cx - w / 2, b[1] - h - 3], [cx - w / 2, b[3] + 3], [b[0] - w - 6, cy - h / 2], [b[2] + 6, cy - h / 2]][side];
  return [x, y, x + w, y + h];
}

function name(scene: Scene): void {
  const on = scene.whole && !scene.sim.gravity && !scene.found && scene.chosen < 0 && scene.hover < 0;
  if (on !== shown) for (const { el } of lands) el.style.opacity = on ? '1' : '0';
  shown = on;
  if (!on) return;
  const [W, H] = [scene.canvas.clientWidth, scene.canvas.clientHeight];
  // Where each name is best is worked out a few times a second; in between it moves with its package.
  const now = performance.now();
  if (now - chosen > 280) {
    chosen = now;
    const all = scene.graph.nodes.map((p, i) => ({ i, group: p.group, files: p.files.length, ...box(scene, i) }));
    const taken: Rect[] = [];
    // The parts with the fewest packages have the least choice: they go first.
    const size = (l: Land) => all.filter((o) => o.group === l.el.dataset.land).length;
    for (const land of [...lands].sort((a, b) => size(a) - size(b))) {
      if (!land.w) [land.w, land.h] = [land.el.offsetWidth, land.el.offsetHeight];
      const area = land.w * land.h;
      let best = { cost: Infinity, i: -1, side: 0, r: [0, 0, 0, 0] as Rect };
      for (const o of all) {
        if (o.group !== land.el.dataset.land) continue;
        for (let side = 0; side < 4; side++) {
          const r = beside(o.box, side, land.w, land.h);
          if (r[0] < scene.edge[0] + 6 || r[1] < scene.edge[1] + 6 || r[2] > W - 6 || r[3] > H - 6) continue;
          // It costs to lie on a package, more on one of another part, and most on another name or on the
          // page's words. Above is where a name is expected, beside a large package better than a small one.
          let cost = [0, 0.25, 0.3, 0.3][side] - (o.files > 40 ? 0.9 : Math.min(12, o.files) * 0.03);
          for (const q of all) if (q.i !== o.i) cost += (shared(r, q.box) / area) * (q.group === o.group ? 2.2 : 3);
          for (const t of [...taken, ...scene.quiet]) cost += shared([r[0] - 8, r[1] - 4, r[2] + 8, r[3] + 4], t) ? 50 : 0;
          // Right beside a package of another part it would be taken for that one's, above all over a drum.
          for (const q of all) if (q.group !== o.group && shared([r[0] - 6, r[1] - 6, r[2] + 6, r[3] + (q.files > 8 ? 3 * land.h : 6)], q.box)) cost += q.files > 8 ? 2 : 0.35;
          // It stays where it is until another place is clearly better, or it would jump as the graph turns.
          if (o.i === land.on && side === land.side) cost -= 0.5;
          if (cost < best.cost) best = { cost, i: o.i, side, r };
        }
      }
      [land.on, land.side] = [best.i, best.side];
      if (best.i >= 0) taken.push(best.r);
    }
  }
  for (const { el, on: i, side, w, h } of lands) {
    if (i < 0) continue;
    const [x, y] = beside(box(scene, i).box, side, w, h);
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
}
addEventListener('resize', () => lands.forEach((l) => (l.w = 0)));

// ---- the graph ----------------------------------------------------------------------------------

async function start(): Promise<void> {
  const { graph, View } = await import('./view');
  const wide = () => innerWidth >= 960;
  const rem = (n: number) => n * parseFloat(getComputedStyle(document.documentElement).fontSize);
  const first: Pose = { at: [2, 0, 4], yaw: 0.3, pitch: 0.12, far: 150 };
  // What the package pointed at uses, in a line of text below the picture.
  const words = $('[data-told]', host)!;
  const rest = [...words.childNodes];
  let told = -1;
  const tell = (scene: Scene) => {
    if (scene.hover === told) return;
    told = scene.hover;
    if (told < 0) return words.replaceChildren(...rest);
    const names = graph.links.filter((l) => l[0] === told).map((l) => graph.nodes[l[1]].name);
    const uses = names.length > 6 ? `${names.slice(0, 5).join(', ')} and ${names.length - 5} more` : names.join(', ').replace(/, ([^,]*)$/, ' and $1');
    words.replaceChildren(Object.assign(document.createElement('strong'), { textContent: graph.nodes[told].path }), uses ? ` uses ${uses}` : ' stands alone');
  };
  const panel = $<HTMLElement>('[data-package]', host)!;
  view = await View.mount(host, {
    // Seen from where it fills the room best: all around for a wide window, from higher up on a tall one.
    pose: (scene) => {
      if (!scene) return first;
      const [room, pitch, yaws] = wide() ? [{ left: rem(3.25), right: 32, top: 72, bottom: 72 }, 0.24, [0, 0.3, 0.6, 1.5, 2, 2.5, 2.9, 3.2, 3.5, 4.2, 4.8, 5.4]] as const : [{ left: 12, right: 12, top: 64, bottom: 30 }, 0.42, [0.6, 0.9, 1.2, 1.5, 1.8, 2.1, 3.6, 4, 4.5, 5]] as const;
      return yaws.map((yaw) => scene.poseAll(yaw, pitch, room)).reduce((a, b) => (b.far < a.far ? b : a));
    },
    onDraw: (scene) => (name(scene), tell(scene)),
    panel,
    room: () => (wide() ? { left: rem(3.5), right: panel.offsetWidth + rem(1.5), top: 40, bottom: 60 } : { left: 8, right: 8, top: 56, bottom: host.querySelector('.stage')!.clientHeight * 0.74 }),
    onChoose: (i) => {
      host.classList.toggle('has-package', i >= 0);
      items.forEach((li) => li.classList.toggle('is-on', Number(li.dataset.node) === i));
      if (i >= 0 && wide()) items.find((li) => Number(li.dataset.node) === i)?.scrollIntoView({ block: 'nearest' });
      history.replaceState(null, '', i >= 0 ? `#${items.find((li) => Number(li.dataset.node) === i)!.querySelector('a')!.textContent}` : location.pathname);
    },
  });
  if (!view) return void host.classList.add('is-still');
  const v = view;
  v.scene.whole = true;
  v.scene.edge = wide() ? [rem(2.25), rem(5)] : [0, rem(4.75)];
  // Come closer, and the packages have their names in place of the parts.
  const far = v.scene.pose.far;
  const near = () => {
    v.scene.whole = v.scene.pose.far > far * 0.8;
    v.wake();
  };
  v.canvas.addEventListener('wheel', () => requestAnimationFrame(near), { passive: true });
  host.addEventListener('click', () => setTimeout(near, 30));
  host.addEventListener('keyup', near);
  for (const li of items) {
    const i = Number(li.dataset.node);
    // With the graph there, the row shows its package; the package's panel leads on to its source.
    const a = li.querySelector('a')!;
    a.title = 'Show it in the graph';
    li.classList.add('is-live');
    li.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || String(getSelection())) return;
      e.preventDefault();
      v.choose(i);
    });
    li.addEventListener('pointerenter', () => ((v.scene.hover = i), v.wake()));
    li.addEventListener('pointerleave', () => ((v.scene.hover = -1), v.wake()));
  }
  const fall = $('[data-gravity]', host)!;
  fall.addEventListener('click', () => {
    const on = fall.getAttribute('aria-pressed') !== 'true';
    fall.setAttribute('aria-pressed', String(on));
    fall.querySelector('[data-label]')!.textContent = on ? 'Turn gravity off' : 'Turn gravity on';
    v.drop(on);
    say(on ? 'Gravity is on.' : 'Gravity is off, and everything is back in its place.');
  });
  narrow();
  const open = () => {
    const want = decodeURIComponent(location.hash.slice(1));
    const li = want && items.find((x) => x.querySelector('a')!.textContent === want);
    if (li) v.choose(Number(li.dataset.node));
  };
  addEventListener('hashchange', open);
  setTimeout(open, 300);
  (window as unknown as { graph?: unknown }).graph = v;
}
const go = () => ('requestIdleCallback' in window ? requestIdleCallback(() => void start(), { timeout: 900 }) : setTimeout(() => void start(), 200));
if (document.readyState === 'complete') go();
else addEventListener('load', go);
