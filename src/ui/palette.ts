// The command palette: one field that finds pages, documentation, the app's commands, settings and
// shortcuts, the packages of the graph, and what this site itself can do. Its index is one JSON file
// made at build time (src/pages/search.json.ts).
import { change, strike } from '../theme/glass';
import { $, say } from './env';

interface Entry {
  /** Kind, title, address, more words, key. */
  k: string;
  t: string;
  u?: string;
  w?: string;
  x?: string;
  do?: () => void;
}
const base = document.querySelector<HTMLAnchorElement>('.brand')!.getAttribute('href')!.replace(/\/$/, '');
let index: Promise<Entry[]> | null = null;
const load = () =>
  (index ??= fetch(`${base}/search.json`)
    .then((r) => r.json() as Promise<Entry[]>)
    .catch(() => ((index = null), [])));
export const warm = (): void => void load();

const press = (q: string) => () => $(q)?.click();
const actions: Entry[] = [
  { k: 'Do', t: 'Change the design: Source or Binary', w: 'theme switch dark colour plain', x: 'Alt+T', do: () => void change() },
  { k: 'Do', t: 'Break this page', w: 'strike hit glass theme shatter crack design', x: 'Alt+B', do: () => setTimeout(() => strike(), 120) },
  { k: 'Do', t: 'Turn gravity on or off', w: 'drop panels physics fall throw', x: 'Alt+G', do: () => document.dispatchEvent(new CustomEvent('site:gravity')) },
  { k: 'Do', t: 'Show this page as lines or as bytes', w: 'view source html hex dump address', do: () => setTimeout(() => document.dispatchEvent(new CustomEvent('site:bytes')), 60) },
  { k: 'Do', t: 'Copy the SHA-256 of the installer', w: 'hash checksum verify', do: press('[data-hash] [data-copy]') },
];

const KIND: Record<string, string> = { Do: 'Do now', Page: 'Pages', Doc: 'Documentation', Command: 'Commands of the app', CLI: 'Command line', Setting: 'Settings of the app', Key: 'pyxforge.toml', Package: 'Packages' };
const LIMIT: Record<string, number> = { Do: 5, Page: 5, Doc: 7, Command: 6, CLI: 4, Setting: 4, Key: 4, Package: 5 };

/** How well an entry answers: 0 is not at all. Every word must be found. */
export function score(e: { t: string; w?: string; k: string }, words: string[]): number {
  const t = e.t.toLowerCase();
  const more = (e.w ?? '').toLowerCase();
  let sum = 0;
  for (const q of words) {
    if (t === q) sum += 120;
    else if (t.startsWith(q)) sum += 60;
    else if (new RegExp(`[^a-z0-9]${q.replace(/[^a-z0-9]/g, '\\$&')}`).test(t)) sum += 40;
    else if (t.includes(q)) sum += 22;
    else if (more.includes(q)) sum += 8;
    else {
      // Letters in order, as in "stp" for "Set Up PyxForge": only for short titles.
      let i = 0;
      for (const c of t) if (c === q[i]) i++;
      if (i < q.length || q.length < 3) return 0;
      sum += 3;
    }
  }
  return sum * (e.k === 'Page' || e.k === 'Do' ? 1.25 : 1) - t.length * 0.12;
}

let dialog: HTMLDialogElement | null = null;

export function open(menu = false): void {
  if (dialog?.open) return dialog.close();
  const back = document.activeElement as HTMLElement | null;
  const d = (dialog = document.createElement('dialog'));
  d.className = 'palette pane';
  d.setAttribute('aria-label', 'Search and commands');
  d.setAttribute('data-no-snapshot', '');
  const input = document.createElement('input');
  Object.assign(input, { type: 'text', placeholder: 'Search docs, commands, shortcuts, packages', autocomplete: 'off', spellcheck: false });
  for (const [k, v] of Object.entries({ role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'palette-list', 'aria-label': 'Search', 'aria-autocomplete': 'list' })) input.setAttribute(k, v);
  const list = document.createElement('div');
  list.id = 'palette-list';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Results');
  const head = document.createElement('div');
  head.className = 'palette-head';
  const close = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Close' });
  close.addEventListener('click', () => d.close());
  head.append(input, close);
  const foot = document.createElement('p');
  foot.className = 'palette-foot keys-only';
  foot.innerHTML = '<span><kbd>↑</kbd> <kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span>';
  d.append(head, list, foot);
  document.body.append(d);

  let shown: Entry[] = [];
  let at = 0;
  const mark = (i: number) => {
    const rows = [...list.querySelectorAll<HTMLElement>('[role="option"]')];
    if (!rows.length) return;
    at = (i + rows.length) % rows.length;
    rows.forEach((r, k) => r.setAttribute('aria-selected', String(k === at)));
    input.setAttribute('aria-activedescendant', rows[at].id);
    rows[at].scrollIntoView({ block: 'nearest' });
  };
  const run = (e: Entry | undefined, tab = false) => {
    if (!e) return;
    d.close();
    if (e.do) e.do();
    else if (tab) window.open(e.u, '_blank', 'noopener');
    else location.href = e.u!;
  };
  const draw = async () => {
    const q = input.value.trim().toLowerCase();
    const all = [...actions, ...(await load())];
    if (!d.isConnected || q !== input.value.trim().toLowerCase()) return;
    const words = q.split(/\s+/).filter(Boolean);
    let groups: [string, Entry[]][];
    if (!words.length) groups = [['Page', all.filter((e) => e.k === 'Page')], ['Do', actions]];
    else {
      const hits = all.map((e) => ({ e, s: score(e, words) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
      const by = new Map<string, Entry[]>();
      for (const { e } of hits) {
        const g = by.get(e.k) ?? by.set(e.k, []).get(e.k)!;
        if (g.length < (LIMIT[e.k] ?? 5)) g.push(e);
      }
      groups = [...by]; // the kind with the best answer comes first
    }
    shown = groups.flatMap((g) => g[1]);
    list.replaceChildren();
    let n = 0;
    for (const [kind, entries] of groups) {
      const box = document.createElement('div');
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', KIND[kind] ?? kind);
      const h = Object.assign(document.createElement('div'), { className: 'palette-kind', textContent: KIND[kind] ?? kind });
      h.setAttribute('aria-hidden', 'true');
      box.append(h);
      for (const e of entries) {
        const row = document.createElement('div');
        row.id = `palette-${n}`;
        row.className = 'palette-row';
        row.setAttribute('role', 'option');
        const title = document.createElement('span');
        title.className = 'palette-title';
        let rest = e.t;
        const first = words.map((w) => rest.toLowerCase().indexOf(w)).filter((i) => i >= 0).sort((a, b) => a - b)[0];
        if (first !== undefined) {
          const w = words.find((x) => rest.toLowerCase().indexOf(x) === first)!;
          title.append(rest.slice(0, first), Object.assign(document.createElement('mark'), { textContent: rest.slice(first, first + w.length) }));
          rest = rest.slice(first + w.length);
        }
        title.append(rest);
        row.append(title);
        if (e.w && e.k !== 'Do') row.append(Object.assign(document.createElement('span'), { className: 'palette-more', textContent: e.w.slice(0, 110) }));
        if (e.x) row.append(Object.assign(document.createElement('kbd'), { textContent: e.x }));
        const i = n++;
        row.addEventListener('pointermove', () => i !== at && mark(i));
        row.addEventListener('click', (ev) => run(e, ev.ctrlKey || ev.metaKey));
        box.append(row);
      }
      list.append(box);
    }
    if (!n) list.append(Object.assign(document.createElement('p'), { className: 'palette-none', textContent: `Nothing is called “${input.value.trim()}”. Try a shorter word, or open the documentation.` }));
    at = 0;
    if (n) mark(0);
    if (words.length) say(n ? `${n} results.` : 'No results.');
  };
  input.addEventListener('input', () => void draw());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') (e.preventDefault(), mark(at + 1));
    else if (e.key === 'ArrowUp') (e.preventDefault(), mark(at - 1));
    else if (e.key === 'Enter') (e.preventDefault(), run(shown[at], e.ctrlKey || e.metaKey));
  });
  d.addEventListener('click', (e) => e.target === d && d.close());
  d.addEventListener('close', () => {
    d.remove();
    dialog = null;
    if (back?.isConnected) back.focus({ preventScroll: true });
  });
  d.showModal();
  if (!menu) input.focus();
  else close.focus();
  void draw();
}
