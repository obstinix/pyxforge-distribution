// The graph beside a text: on the documentation pages, on their overview and on the releases page. It
// looks at the packages the text is about, and moves on when the text does. Only on wide screens, and
// only once the page has nothing else to do; until then, and without WebGL, there is the flat map.
import { $$ } from '../ui/env';

// Not on small screens: there the flat map says the same for nothing.
const host = innerWidth < 960 ? undefined : $$('[data-beside]').find((h) => h.offsetParent);

async function start(host: HTMLElement): Promise<void> {
  const { graph, View } = await import('./view');
  const ids = (paths: string) => new Set(paths.split(' ').filter(Boolean).map((p) => graph.nodes.findIndex((n) => n.path === p)).filter((i) => i >= 0));
  let about = ids(host.dataset.beside!);
  const small = host.clientWidth < 420;
  const base = document.querySelector<HTMLAnchorElement>('.brand')!.getAttribute('href')!.replace(/\/$/, '');
  const view = await View.mount(host, {
    // From the side that fills the frame best.
    pose: (scene) => {
      if (!scene) return { at: [0, 0, 0], yaw: 0.3, pitch: 0.14, far: 150 };
      const room = small ? { left: 26, right: 26, top: 30, bottom: 12 } : { left: 24, right: 24, top: 46, bottom: 20 };
      const tall = host.clientHeight > host.clientWidth;
      const best = (tall ? [0.3, 0.8, 1.3, 1.8] : [0.3, -0.1, 0.6]).map((yaw) => scene.poseAll(yaw, tall ? 0.45 : 0.14, room, about)).reduce((a, b) => (b.far < a.far ? b : a));
      // What stands near the eye is larger than its place: a step back.
      return { ...best, far: best.far * (tall ? 1.22 : 1.06) };
    },
    room: () => ({ left: 0, right: 0, top: 0, bottom: 0 }),
    onPick: (i) => (location.href = `${base}/explore#${graph.nodes[i].path}`),
  });
  if (!view) return;
  const { scene } = view;
  scene.arrive = 1;
  scene.compile = 0;
  scene.few = true;
  scene.path = about;
  const look = (paths: string) => {
    const next = ids(paths);
    if (!next.size) return;
    scene.path = about = next;
    view.travel();
    view.wake();
  };
  const first = host.dataset.beside!;
  const note = document.querySelector<HTMLElement>('[data-beside-note]');
  const words = note?.textContent ?? '';
  // A list whose rows are about packages: the one pointed at is looked at.
  for (const row of $$('[data-lights]')) {
    const go = () => {
      look(row.dataset.lights!);
      const names = row.dataset.lights!.split(' ').filter(Boolean).map((p) => p.split('/').at(-1));
      if (note) note.textContent = names.length ? `${row.querySelector('a')!.textContent}: ${names.join(', ')}` : words;
    };
    row.addEventListener('pointerenter', go);
    row.addEventListener('focusin', go);
    row.addEventListener('pointerleave', () => {
      look(first);
      if (note) note.textContent = words;
    });
  }
  // Sections that are about packages: the one being read.
  const parts = $$('[data-about]');
  let now: HTMLElement | undefined;
  const read = () => {
    const line = innerHeight * 0.42;
    const at = parts.filter((p) => p.getBoundingClientRect().top < line).at(-1);
    if (at === now) return;
    now = at;
    parts.forEach((p) => p.classList.toggle('is-read', p === at));
    look(at?.dataset.about || first);
  };
  if (parts.length) {
    addEventListener('scroll', read, { passive: true });
    read();
  }
}
if (host) {
  // Only when somebody comes near it: at the foot of a page many never do.
  const near = new IntersectionObserver(
    (list) => {
      if (!list.some((e) => e.isIntersecting)) return;
      near.disconnect();
      if ('requestIdleCallback' in window) requestIdleCallback(() => void start(host), { timeout: 1500 });
      else setTimeout(() => void start(host), 400);
    },
    { rootMargin: '400px' },
  );
  const go = () => near.observe(host);
  if (document.readyState === 'complete') go();
  else addEventListener('load', go);
}
