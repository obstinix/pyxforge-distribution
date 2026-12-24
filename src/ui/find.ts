// The search in the drawer: one large line, and the results under it. The index is loaded when somebody
// points at the search or opens it.
import { $, say } from './env';
import { entries, score, type Entry } from './search';

const KIND: Record<string, string> = { Page: 'Pages', Doc: 'Documentation', Command: 'Commands of the app', CLI: 'Command line', Setting: 'Settings of the app', Key: 'pyxforge.toml', Package: 'Packages' };
const LIMIT = 9;

export function mountFind(root: HTMLElement, o: { grown: () => void; close: () => void }) {
  const input = $<HTMLInputElement>('input', root)!;
  const list = $('[data-found]', root)!;
  let shown: Entry[] = [];
  let at = 0;
  const mark = (i: number) => {
    const rows = [...list.querySelectorAll<HTMLElement>('[role="option"]')];
    if (!rows.length) return input.removeAttribute('aria-activedescendant');
    at = (i + rows.length) % rows.length;
    rows.forEach((r, k) => r.setAttribute('aria-selected', String(k === at)));
    input.setAttribute('aria-activedescendant', rows[at].id);
    rows[at].scrollIntoView({ block: 'nearest' });
  };
  const go = (e: Entry | undefined, tab = false) => {
    if (!e) return;
    if (tab) return void window.open(e.u, '_blank', 'noopener');
    o.close();
    location.href = e.u;
  };
  const row = (e: Entry, i: number, words: string[]) => {
    const el = document.createElement('div');
    el.id = `found-${i}`;
    el.className = 'found-row';
    el.setAttribute('role', 'option');
    const title = document.createElement('span');
    const low = e.t.toLowerCase();
    const word = words.filter((w) => low.includes(w)).sort((a, b) => low.indexOf(a) - low.indexOf(b))[0];
    if (word) {
      const from = low.indexOf(word);
      title.append(e.t.slice(0, from), Object.assign(document.createElement('mark'), { textContent: e.t.slice(from, from + word.length) }), e.t.slice(from + word.length));
    } else title.append(e.t);
    el.append(title, Object.assign(document.createElement('small'), { textContent: e.x ?? (e.k === 'Doc' && e.w?.startsWith('In ') ? e.w : KIND[e.k]) }));
    el.addEventListener('pointermove', () => i !== at && mark(i));
    el.addEventListener('click', (ev) => go(e, ev.ctrlKey || ev.metaKey));
    return el;
  };
  const draw = async () => {
    const q = input.value.trim().toLowerCase();
    const all = await entries();
    if (q !== input.value.trim().toLowerCase()) return;
    const words = q.split(/\s+/).filter(Boolean);
    const best = words.length ? all.map((e) => ({ e, s: score(e, words) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.e) : [];
    // Two commands can have one name and stand in one place of the documentation.
    shown = best.filter((e, i) => best.findIndex((x) => x.t === e.t && x.u === e.u) === i).slice(0, LIMIT);
    list.replaceChildren(...shown.map((e, i) => row(e, i, words)));
    if (words.length && !shown.length) list.append(Object.assign(document.createElement('p'), { textContent: `Nothing is called “${input.value.trim()}”. Try a shorter word.` }));
    input.setAttribute('aria-expanded', String(shown.length > 0));
    mark(0);
    o.grown();
    if (words.length) say(shown.length ? `${shown.length} results.` : 'No results.');
  };
  input.addEventListener('input', () => void draw());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') (e.preventDefault(), mark(at + 1));
    else if (e.key === 'ArrowUp') (e.preventDefault(), mark(at - 1));
    else if (e.key === 'Enter') (e.preventDefault(), go(shown[at], e.ctrlKey || e.metaKey));
  });
  return {
    warm: () => void entries(),
    start: () => {
      input.focus({ preventScroll: true });
      input.select();
      void draw();
    },
    stop: () => {
      input.value = '';
      list.replaceChildren();
      shown = [];
      input.setAttribute('aria-expanded', 'false');
    },
  };
}
