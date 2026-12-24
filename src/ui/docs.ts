// The documentation's own scripts: which heading is being read, and heading links that copy themselves.
import { $, $$, say } from './env';

const spy = $('[data-spy]');
if (spy) {
  const links = new Map($$<HTMLAnchorElement>('a', spy).map((a) => [a.hash.slice(1), a]));
  const heads = [...links.keys()].map((id) => document.getElementById(id)!).filter(Boolean);
  const box = spy.closest<HTMLElement>('.on-page')!;
  let now: HTMLElement | undefined;
  const mark = () => {
    const line = 0.22 * innerHeight;
    // At the very end the last heading may never reach the line: the end of the page belongs to it.
    const end = scrollY + innerHeight > document.documentElement.scrollHeight - 4;
    const next = end ? heads.at(-1) : heads.filter((h) => h.getBoundingClientRect().top < line).at(-1);
    if (next === now) return;
    if (now) links.get(now.id)!.removeAttribute('aria-current');
    now = next;
    if (!next) return;
    const a = links.get(next.id)!;
    a.setAttribute('aria-current', 'location');
    if (a.offsetTop < box.scrollTop || a.offsetTop > box.scrollTop + box.clientHeight - 40) box.scrollTop = a.offsetTop - box.clientHeight / 2;
  };
  addEventListener('scroll', mark, { passive: true });
  mark();
}

// On the overview, pointing at a page lights the packages it is about.
const map = $('.over [data-map]');
if (map) {
  const at = $$('[data-at]', map);
  const links = $$<SVGPathElement & HTMLElement>('[data-link]', map).map((p) => [p, ...p.dataset.link!.split(' ')] as const);
  const light = (ids: string[]) => {
    const on = new Set(ids);
    at.forEach((g) => g.classList.toggle('is-on', on.has(g.dataset.at!)));
    links.forEach(([p, a, b]) => (p.classList.toggle('is-on', on.has(a) && on.has(b)), p.classList.toggle('is-near', on.has(a) !== on.has(b))));
  };
  const first = at.filter((g) => g.classList.contains('is-on')).map((g) => g.dataset.at!);
  for (const li of $$('[data-lights]')) {
    const ids = li.dataset.lights!.split(' ').filter(Boolean);
    for (const e of ['pointerenter', 'focusin']) li.addEventListener(e, () => ids.length && light(ids));
  }
  $('.over .parts')!.addEventListener('pointerleave', () => light(first));
}

document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('.anchor');
  if (!a || !navigator.clipboard) return;
  void navigator.clipboard.writeText(a.href).then(() => say('Link to this heading copied.'), () => {});
});
