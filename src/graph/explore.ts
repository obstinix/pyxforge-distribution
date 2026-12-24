// Explore: the graph at its full size, with search and filters over the same list of packages.
import { $, $$, calm } from '../ui/env';
import type { Pose } from './scene';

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

async function start(): Promise<void> {
  const { View } = await import('./view');
  const wide = () => innerWidth >= 960;
  const rem = (n: number) => n * parseFloat(getComputedStyle(document.documentElement).fontSize);
  const first: Pose = { at: [2, 0, 4], yaw: 0.3, pitch: 0.12, far: 150 };
  view = await View.mount(host, {
    // On a tall screen it is seen from where it is narrowest, and from higher up.
    // Seen from where it fills the room best: all around for a wide window, from higher up on a tall one.
    pose: (scene) => {
      if (!scene) return first;
      const [room, pitch, yaws] = wide() ? [{ left: 30, right: 30, top: 34, bottom: 52 }, 0.2, [0, 0.3, 0.6, 2.9, 3.2, 3.5]] as const : [{ left: 10, right: 10, top: 34, bottom: 14 }, 0.42, [0.6, 0.9, 1.2, 1.5, 1.8, 2.1]] as const;
      return yaws.map((yaw) => scene.poseAll(yaw, pitch, room)).reduce((a, b) => (b.far < a.far ? b : a));
    },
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
  document.addEventListener('gravity', (e) => v.drop((e as CustomEvent<boolean>).detail));
  narrow();
  // Until somebody takes it in hand the graph explains itself: one package after the other, lit with
  // what it uses, and named below.
  const { graph } = await import('./view');
  const tour = ['internal/qemu', 'internal/gdb', 'internal/build', 'internal/lsp', 'internal/git', 'internal/term'].map((p) => graph.nodes.findIndex((n) => n.path === p)).filter((i) => i >= 0);
  const words = $('[data-tour]', host)!;
  let k = 0;
  const next = () => {
    const i = tour[k++ % tour.length];
    const to = graph.links.filter((l) => l[0] === i).map((l) => l[1]);
    const names = to.map((j) => graph.nodes[j].name);
    const uses = new Set([i, ...to]);
    v.scene.lead = { node: i, uses };
    // The camera goes to where all of them can be seen.
    const room = wide() ? { left: 70, right: 70, top: 70, bottom: 120 } : { left: 24, right: 24, top: 60, bottom: 40 };
    const from = Array.from({ length: 16 }, (_, n) => (n / 16) * Math.PI * 2).flatMap((yaw) => [0.12, 0.5].map((pitch) => {
      const q = v.scene.poseAll(yaw, pitch, room, uses);
      return { ...q, far: Math.max(q.far * 1.08, 58) };
    }));
    const p = from.map((q) => [q, v.scene.hidden(q, uses) * 60 + q.far] as const).reduce((a, b) => (b[1] < a[1] ? b : a))[0];
    const near = (yaw: number) => yaw + Math.round((v.scene.pose.yaw - yaw) / (2 * Math.PI)) * 2 * Math.PI;
    v.scene.go({ ...p, yaw: near(p.yaw), far: p.far }, 1.6);
    words.replaceChildren(Object.assign(document.createElement('strong'), { textContent: graph.nodes[i].path }), names.length ? ` uses ${names.join(', ').replace(/, ([^,]*)$/, ' and $1')}` : ' stands alone');
    v.wake();
  };
  next();
  const timer = calm() ? 0 : window.setInterval(() => !document.hidden && v.scene.lead && next(), 6000);
  const stop = () => {
    clearInterval(timer);
    if (!v.scene.lead) return;
    v.scene.lead = null;
    words.textContent = '';
    if (v.scene.chosen < 0) v.home();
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
