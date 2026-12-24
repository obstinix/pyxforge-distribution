// Explore: the graph at its full size, with search and filters over the same list of packages.
import { $, $$ } from '../ui/env';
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
  // Near enough to see that the sheets are files: a few packages at the sides are left for later.
  const closer = (p: Pose): Pose => ({ ...p, far: p.far * 0.8 });
  const first: Pose = { at: [2, 0, 4], yaw: 0.3, pitch: 0.12, far: 150 };
  view = await View.mount(host, {
    // On a tall screen it is seen from where it is narrowest, and from higher up.
    pose: (scene) => (!scene ? first : wide() ? closer(scene.poseAll(0.3, 0.12, { left: 24, right: 24, top: 34, bottom: 64 })) : [0.6, 0.9, 1.2, 1.5, 1.8, 2.1].map((yaw) => scene.poseAll(yaw, 0.42, { left: 2, right: 2, top: 30, bottom: 14 })).reduce((a, b) => (b.far < a.far ? b : a))),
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
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'show';
    b.textContent = 'Show in the graph';
    b.addEventListener('click', () => v.choose(i));
    li.append(b);
    li.addEventListener('pointerenter', () => ((v.scene.hover = i), v.wake()));
    li.addEventListener('pointerleave', () => ((v.scene.hover = -1), v.wake()));
  }
  document.addEventListener('gravity', (e) => v.drop((e as CustomEvent<boolean>).detail));
  narrow();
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
