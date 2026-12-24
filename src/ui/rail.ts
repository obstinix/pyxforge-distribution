// Binary shows the page as a map of its file: in the margin every section stands at its place, with its
// address, and a bar shows the part that is on the screen. It repeats the headings, so only the pointer
// uses it.
import { calm } from './env';

export function mountRail(heads: HTMLElement[]): void {
  const rail = document.createElement('div');
  rail.className = 'rail';
  rail.setAttribute('aria-hidden', 'true');
  const seen = document.createElement('i');
  const marks = heads.map((h) => {
    const a = document.createElement('a');
    a.tabIndex = -1;
    a.href = h.id ? `#${h.id}` : '#';
    a.textContent = h.dataset.at!;
    a.title = h.textContent!;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      h.scrollIntoView({ block: 'start', behavior: calm() ? 'instant' : 'smooth' });
    });
    return a;
  });
  rail.append(seen, ...marks);
  document.body.append(rail);

  let tops: number[] = [];
  let long = 1;
  const place = () => {
    const h = rail.clientHeight;
    if (!h) return;
    long = document.documentElement.scrollHeight;
    tops = heads.map((x) => x.getBoundingClientRect().top + scrollY);
    // At their places down the page, but never on top of each other.
    let last = -14;
    const gap = Math.min(14, (h - 14) / marks.length);
    marks.forEach((m, i) => {
      const at = Math.min((tops[i] / long) * h, h - (marks.length - i) * gap);
      // Several side by side are one place on the way down: the first of them stands for all.
      const beside = i > 0 && Math.abs(tops[i] - tops[i - 1]) < 4;
      m.hidden = beside;
      if (beside) return;
      last = Math.max(last + gap, at);
      m.style.top = `${last.toFixed(1)}px`;
    });
    follow();
  };
  const follow = () => {
    const h = rail.clientHeight;
    if (!h) return;
    seen.style.top = `${(scrollY / long) * h}px`;
    seen.style.height = `${Math.max(8, (innerHeight / long) * h)}px`;
    const now = tops.filter((t) => t < scrollY + innerHeight * 0.4).length - 1;
    marks.forEach((m, i) => m.classList.toggle('is-now', i === now));
  };
  new ResizeObserver(place).observe(document.body);
  document.addEventListener('themechange', place);
  addEventListener('scroll', follow, { passive: true });
  place();
}
