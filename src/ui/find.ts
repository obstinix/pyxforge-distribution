// The search in the drawer: one large line with a block for a cursor, and the results under it. What is typed
// is also written across the picture behind the page, and every result that arrives sends a ripple through it
// (src/ui/ascii.ts). The index is loaded when somebody points at the search or opens it.
import { ascii } from './ascii';
import { $, calm, say } from './env';
import { entries, find, marked, telling, type Entry } from './search';
import type { Room } from './writing';

const KIND: Record<string, string> = { Page: 'Pages', Doc: 'Documentation', Command: 'Commands of the app', CLI: 'Command line', Setting: 'Settings of the app', Key: 'pyxforge.toml', Package: 'Packages' };
/** How many results there are at most, and how long after each other they arrive, in milliseconds. */
const MOST = 20;
const APART = 62;

export function mountFind(root: HTMLElement, o: { grown: () => void; close: () => void; tab: HTMLElement }) {
  const input = $<HTMLInputElement>('input', root)!;
  const list = $('[data-found]', root)!;
  const none = $('[data-none]', root)!;
  const caret = $('[data-caret]', root)!;
  const pen = document.createElement('canvas').getContext('2d')!;
  let shown: Entry[] = [];
  let at = 0;
  let open = false;
  /** How many results can be seen at once: the letters behind need room, too. */
  let rows = 6;
  let coming: number[] = [];

  // ---- room --------------------------------------------------------------------------------------

  /** Shares the window between the results and the letters, and says where the letters go. */
  const share = (): Room => {
    const [w, h] = [document.documentElement.clientWidth, visualViewport?.height ?? innerHeight];
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const [row, gap] = [2.75 * rem, 0.75 * rem];
    const under = list.childElementCount ? list.offsetHeight + gap : none.hidden ? 0 : none.offsetHeight + gap;
    const bare = root.offsetHeight - under + o.tab.offsetHeight;
    rows = Math.max(h < 430 ? 2 : 3, Math.min(7, Math.floor((h * 0.56 - bare - gap) / row)));
    list.style.setProperty('--rows', String(rows));
    const side = parseFloat(getComputedStyle($('[data-bar]')!).paddingLeft);
    const air = Math.max(10, Math.min(30, h * 0.03));
    return { left: side, right: w - side, top: bare + gap + rows * row + air, bottom: h - air };
  };
  const write = () => ascii?.write(input.value, share());

  /** The cursor is a block, behind the letter it stands at. */
  const place = () => {
    const s = getComputedStyle(input);
    pen.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const before = input.value.slice(0, input.selectionEnd ?? 0);
    caret.style.transform = `translateX(${pen.measureText(before).width + before.length * (parseFloat(s.letterSpacing) || 0) - input.scrollLeft}px)`;
    caret.hidden = input.selectionStart !== input.selectionEnd;
    // It stands still while somebody types.
    for (const a of caret.getAnimations()) a.currentTime = 0;
  };
  for (const kind of ['input', 'scroll', 'focus', 'click']) input.addEventListener(kind, place);
  input.addEventListener('keydown', () => requestAnimationFrame(place));
  document.addEventListener('selectionchange', () => document.activeElement === input && place());

  // ---- results -----------------------------------------------------------------------------------

  const mark = (i: number) => {
    const all = [...list.querySelectorAll<HTMLElement>('[role="option"]')];
    if (!all.length) return input.removeAttribute('aria-activedescendant');
    at = (i + all.length) % all.length;
    all.forEach((r, k) => r.setAttribute('aria-selected', String(k === at)));
    input.setAttribute('aria-activedescendant', all[at].id);
    all[at].scrollIntoView({ block: 'nearest' });
  };
  const go = (e: Entry | undefined, tab = false) => {
    if (!e) return;
    if (tab) return void window.open(e.u, '_blank', 'noopener');
    o.close();
    location.href = e.u;
  };
  const key = (e: Entry) => `${e.t}\n${e.u}`;
  const row = (e: Entry, i: number, words: string[]) => {
    const el = document.createElement('div');
    el.id = `found-${i}`;
    el.className = 'found-row';
    el.setAttribute('role', 'option');
    const title = document.createElement('span');
    for (const [part, hit] of marked(e.t, words)) title.append(hit ? Object.assign(document.createElement('mark'), { textContent: part }) : part);
    el.append(title, Object.assign(document.createElement('small'), { textContent: e.x ?? (e.k === 'Doc' && e.w?.startsWith('In ') ? e.w : KIND[e.k]) }));
    el.addEventListener('pointermove', () => i !== at && mark(i));
    el.addEventListener('click', (ev) => go(e, ev.ctrlKey || ev.metaKey));
    return el;
  };
  /** Those that were not there before come one after the other. Each drops a ripple into the picture: they go
      along the lower edge of the sheet, from left to right. */
  const arrive = (all: HTMLElement[], before: Set<string>) => {
    const new_ = all.slice(0, rows).filter((_, i) => !before.has(key(shown[i]))).length;
    let n = 0;
    all.slice(0, rows).forEach((el, i) => {
      if (calm() || before.has(key(shown[i]))) return;
      el.classList.add('is-coming');
      const along = (n + 0.5) / new_;
      coming.push(window.setTimeout(() => {
        el.classList.remove('is-coming');
        const [a, b] = [root.getBoundingClientRect(), o.tab.getBoundingClientRect()];
        ascii?.wave(a.left + a.width * along, b.top + 8);
      }, APART * n++));
    });
  };
  const draw = async () => {
    const typed = input.value;
    const all = await entries();
    if (typed !== input.value || !open) return;
    const words = telling(typed);
    const here = [...list.children].flatMap((el, i) => (i < rows && !el.classList.contains('is-coming') && shown[i] ? [key(shown[i])] : []));
    coming.forEach(clearTimeout);
    coming = [];
    shown = find(all, typed, MOST);
    const made = shown.map((e, i) => row(e, i, words));
    list.replaceChildren(...made);
    none.hidden = !words.length || shown.length > 0;
    none.textContent = all.length ? `Nothing is called “${typed.trim()}”. Try a shorter word.` : 'The list of pages did not arrive. Try again in a moment.';
    list.scrollTop = 0;
    input.setAttribute('aria-expanded', String(shown.length > 0));
    arrive(made, new Set(here));
    mark(0);
    o.grown();
    if (words.length) say(shown.length ? `${shown.length === MOST ? 'More than ' : ''}${shown.length} result${shown.length === 1 ? '' : 's'}. ${shown[0].t} is the first.` : 'No results.');
  };

  input.addEventListener('input', () => {
    write();
    void draw();
  });
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown') (e.preventDefault(), mark(at + 1));
    else if (e.key === 'ArrowUp') (e.preventDefault(), mark(at - 1));
    else if (e.key === 'Enter') {
      e.preventDefault();
      const tab = e.ctrlKey || e.metaKey;
      // Somebody may be faster than the list.
      if (shown.length || !input.value.trim()) go(shown[at], tab);
      else void draw().then(() => go(shown[at], tab));
    }
  });
  const fit = () => {
    if (!open) return;
    write();
    place();
    o.grown();
  };
  addEventListener('resize', fit);
  visualViewport?.addEventListener('resize', fit);

  return {
    warm: () => void entries(),
    start: () => {
      input.focus({ preventScroll: true });
      if (open) return;
      open = true;
      void entries();
      // The page goes first, unless somebody types at once.
      setTimeout(() => open && !input.value && write(), calm() ? 0 : 240);
      place();
    },
    stop: () => {
      if (!open) return;
      open = false;
      coming.forEach(clearTimeout);
      coming = [];
      input.value = '';
      list.replaceChildren();
      none.hidden = true;
      shown = [];
      input.setAttribute('aria-expanded', 'false');
      ascii?.write('', null);
    },
  };
}
