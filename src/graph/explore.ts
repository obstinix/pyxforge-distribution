// Explore: the graph at its full size, with search and filters over the same list of packages.
import { $, $$, calm, say } from '../ui/env';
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

/** What is shown one after the other until somebody takes over. */
const TOUR = ['internal/qemu', 'internal/gdb', 'internal/build', 'internal/lsp', 'internal/git', 'internal/term'];
/** The names of the eight parts, over where each of them is, while the whole can be seen. */
const lands = $$('[data-land]', host).map((el) => ({ el, on: -1, w: 0, h: 0 }));
type Rect = [x0: number, y0: number, x1: number, y1: number];
const meet = (a: Rect, b: Rect) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
let shown = false;
let chosen = -Infinity; // when the places were last chosen
function name(scene: Scene): void {
  const on = scene.whole && !scene.sim.gravity && !scene.found && scene.chosen < 0;
  if (on !== shown) for (const { el } of lands) el.style.opacity = on ? '1' : '0';
  shown = on;
  if (!on) return;
  const [W, H] = [scene.canvas.clientWidth, scene.canvas.clientHeight];
  const { nodes } = scene.graph;
  const box = (i: number) => {
    const s = scene.project(scene.sim.pos[i]);
    const p = nodes[i];
    const m = p.files.length;
    const [w, h] = m > 8 ? [p.r * 0.8, p.r * 0.85] : [3.6 + 0.31 * (m - 1), 3.2 + 0.31 * (m - 1)];
    return { p, i, z: s.z, x: s.x, box: [s.x - w * s.px, s.y - h * s.px, s.x + w * s.px, s.y + h * s.px] as Rect };
  };
  // A line above a package that is lit, whose own name is there.
  const up = scene.lead ? 19 : 4;
  const over = (o: ReturnType<typeof box>, w: number, h: number): Rect => {
    const x = Math.min(W - w - 8, Math.max(8, o.x - w / 2));
    const y = Math.min(H - h - 8, Math.max(8, o.box[1] - h - up));
    return [x, y, x + w, y + h];
  };
  // Where each name is best is worked out a few times a second; in between it moves with its package.
  const now = performance.now();
  if (now - chosen > 280) {
    chosen = now;
    const all = nodes.map((_, i) => box(i));
    const taken: Rect[] = all.filter((o) => scene.lead?.uses.has(o.i)).map((o) => [o.x - o.p.name.length * 4.6 - 6, o.box[1] - 19, o.x + o.p.name.length * 4.6 + 6, o.box[1] + 2]);
    for (const land of lands) {
      if (!land.w) [land.w, land.h] = [land.el.offsetWidth, land.el.offsetHeight];
      const places = all.filter((o) => o.p.group === land.el.dataset.land).map((o) => {
        const r = over(o, land.w, land.h);
        // Best over a large package, on nothing of another part, and clear of the other names. It stays
        // with the package it is at until another is clearly better, or it would jump as the graph turns.
        let cost = -(o.p.files.length > 40 ? 8 : Math.min(3, o.p.files.length * 0.25)) - (o.i === land.on ? 1.2 : 0);
        let hidden = 0;
        for (const q of all) {
          if (q.p.group === o.p.group) continue;
          // Right above a drum of another part a name would be taken for the drum's.
          if (meet(r, q.p.files.length > 8 ? [q.box[0], q.box[1] - 3 * land.h, q.box[2], q.box[3]] : q.box)) cost += q.p.files.length > 8 ? 4 : 1;
          if (q.z < o.z && meet(q.box, [o.x - 2, o.box[1], o.x + 2, o.box[1] + 8])) hidden = 1.5;
        }
        return { i: o.i, r, cost: cost + hidden + taken.filter((t) => meet(r, t)).length * 9 };
      });
      const best = places.reduce((a, b) => (b.cost < a.cost ? b : a));
      land.on = best.i;
      taken.push(best.r);
    }
  }
  for (const { el, on: i, w, h } of lands) {
    const [x, y] = over(box(i), w, h);
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
}
addEventListener('resize', () => lands.forEach((l) => (l.w = 0)));

async function start(): Promise<void> {
  const { View } = await import('./view');
  const wide = () => innerWidth >= 960;
  const rem = (n: number) => n * parseFloat(getComputedStyle(document.documentElement).fontSize);
  const first: Pose = { at: [2, 0, 4], yaw: 0.3, pitch: 0.12, far: 150 };
  view = await View.mount(host, {
      // Seen from where it fills the room best: all around for a wide window, from higher up on a tall one.
    pose: (scene) => {
      if (!scene) return first;
      const [room, pitch, yaws] = wide() ? [{ left: 30, right: 30, top: 34, bottom: 52 }, 0.2, [0, 0.3, 0.6, 1.5, 2, 2.5, 2.9, 3.2, 3.5, 4.2, 4.8, 5.4]] as const : [{ left: 10, right: 10, top: 34, bottom: 14 }, 0.42, [0.6, 0.9, 1.2, 1.5, 1.8, 2.1, 3.6, 4, 4.5, 5]] as const;
      // The packages that are shown one after the other should not be behind the rest.
      const shown = new Set(scene.graph.nodes.flatMap((n, i) => (TOUR.includes(n.path) ? [i] : [])));
      return yaws.map((yaw) => scene.poseAll(yaw, pitch, room)).map((p) => [p, p.far + scene.hidden(p, shown) * 12] as const).reduce((a, b) => (b[1] < a[1] ? b : a))[0];
    },
    onDraw: name,
    panel: $<HTMLElement>('[data-package]', host) ?? undefined,
    room: () => (wide() ? { left: 16, right: rem(25.5), top: 40, bottom: 60 } : { left: 8, right: 8, top: 56, bottom: host.querySelector('.stage')!.clientHeight * 0.74 }),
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
  // Until somebody takes it in hand the graph explains itself: one package after the other, lit with
  // what it uses, and named below.
  const { graph } = await import('./view');
  const tour = TOUR.map((p) => graph.nodes.findIndex((n) => n.path === p)).filter((i) => i >= 0);
  const words = $('[data-tour]', host)!;
  let k = 0;
  const next = () => {
    const i = tour[k++ % tour.length];
    const to = graph.links.filter((l) => l[0] === i).map((l) => l[1]);
    const names = to.map((j) => graph.nodes[j].name);
    const uses = new Set([i, ...to]);
    v.scene.lead = { node: i, uses };
    words.replaceChildren(Object.assign(document.createElement('strong'), { textContent: graph.nodes[i].path }), names.length ? ` uses ${names.join(', ').replace(/, ([^,]*)$/, ' and $1')}` : ' stands alone');
    v.wake();
  };
  // Where there is room for the names of both, the parts and what is lit.
  if (wide()) next();
  const timer = calm() ? 0 : window.setInterval(() => !document.hidden && v.scene.lead && next(), 6000);
  const stop = () => {
    clearInterval(timer);
    host.classList.add('is-taken');
    if (!v.scene.lead) return;
    v.scene.lead = null;
    words.textContent = '';
    v.wake();
  };
  for (const e of ['pointerdown', 'keydown', 'wheel']) host.addEventListener(e, stop, { once: true, passive: true });
  v.canvas.addEventListener('pointermove', stop, { once: true });
  const open = () => {
    const want = decodeURIComponent(location.hash.slice(1));
    const li = want && items.find((x) => x.querySelector('a')!.textContent === want);
    if (li) v.choose(Number(li.dataset.node));
  };
  addEventListener('hashchange', open);
  setTimeout(open, 900);
  (window as unknown as { graph?: unknown }).graph = v;
}
const go = () => ('requestIdleCallback' in window ? requestIdleCallback(() => void start(), { timeout: 900 }) : setTimeout(() => void start(), 200));
if (document.readyState === 'complete') go();
else addEventListener('load', go);
