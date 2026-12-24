// The window of the editor. A file is a plain text box with its coloured text under it, as large as the text,
// so that both scroll as one thing and the browser's own typing, selecting and undoing stay what they are.
// It marks what the assembler complained about, where the machine stands, and where it is to stop.
// The steps back are its own: a browser keeps one list of them for all text boxes of a page, and forgets it when
// one of them is emptied, as the terminal's is after every command.
import { highlight } from '../lib/highlight';
import type { Files } from '../panels/files';
import { $, calm } from '../ui/env';

export interface Editor {
  /** Opens a file, at a line if one is named. */
  open: (path: string, line?: number, focus?: boolean) => void;
  /** Marks lines of a file: what is wrong with them. */
  wrong: (path: string, notes: { line: number; text: string; kind: string }[]) => void;
  /** Marks the line the machine stands at, and those where it is to stop. */
  at: (path: string, line: number | null, stops: number[]) => void;
  focus: () => void;
}
/** A text, and what was selected in it. */
type Then = { text: string; a: number; b: number };
interface Sheet {
  path: string;
  tab: HTMLButtonElement;
  view: HTMLElement;
  text: HTMLTextAreaElement;
  shown: HTMLElement;
  lines: HTMLElement;
  notes: { line: number; text: string; kind: string }[];
  stops: number[];
  at: number | null;
  /** The steps back, and those that were taken back. */
  past: Then[];
  future: Then[];
  /** The change being made: how, and when. What is typed in one go is one step. */
  doing: { how: string; at: number };
}
const LANGUAGES: Record<string, string> = { asm: 'nasm', inc: 'nasm', s: 'nasm', toml: 'toml', c: 'c', json: 'json' };
const STEP = '    ';
const STEPS = 300;

/** @param stop somebody wants the machine to stop at a line, or not any more */
export function mountEditor(root: HTMLElement, files: Files, stop: (path: string, line: number) => void): Editor {
  const tabs = $('[data-files]', root)!;
  const views = $('[data-views]', root)!;
  const says = $('[data-wrong]', root)!;
  const sheets = new Map<string, Sheet>();
  let now: Sheet | null = null;

  const paint = (s: Sheet) => {
    const { value } = s.text;
    const lang = LANGUAGES[s.path.slice(s.path.lastIndexOf('.') + 1)] ?? '';
    // A very long text is typed as fast as a short one, without colours.
    if (value.length < 80000) s.shown.innerHTML = `${highlight(value, lang)}\n`;
    else s.shown.textContent = `${value}\n`;
    const n = value.split('\n').length;
    while (s.lines.childElementCount > n) s.lines.lastElementChild!.remove();
    while (s.lines.childElementCount < n) s.lines.append(Object.assign(document.createElement('span'), { textContent: String(s.lines.childElementCount + 1) }));
  };
  const mark = (s: Sheet) => {
    [...s.lines.children].forEach((el, i) => {
      const note = s.notes.find((n) => n.line === i + 1);
      el.classList.toggle('is-wrong', !!note);
      el.classList.toggle('is-at', s.at === i + 1);
      el.classList.toggle('is-stop', s.stops.includes(i + 1));
    });
    s.view.style.setProperty('--at', String((s.at ?? 0) - 1));
    s.view.classList.toggle('has-at', s.at !== null);
    if (s !== now) return;
    const [first] = s.notes;
    says.hidden = !first;
    says.textContent = first ? `${s.path.slice(s.path.lastIndexOf('/') + 1)}:${first.line}: ${first.kind}: ${first.text}${s.notes.length > 1 ? ` (and ${s.notes.length - 1} more)` : ''}` : '';
  };
  const then = (s: Sheet): Then => ({ text: s.text.value, a: s.text.selectionStart, b: s.text.selectionEnd });
  /** Remembers the text as it is, before it changes: unless the change goes on with the one before. */
  const keep = (s: Sheet, how = '', fresh = false) => {
    const now = performance.now();
    const goes = how && !fresh && how === s.doing.how && now - s.doing.at < 900 && s.text.selectionStart === s.text.selectionEnd;
    s.doing = { how, at: now };
    s.future = [];
    if (goes) return;
    s.past.push(then(s));
    if (s.past.length > STEPS) s.past.shift();
  };
  const changed = (s: Sheet) => {
    files.write(s.path, s.text.value, s);
    // What was wrong may be right now: the next build says so.
    s.notes = [];
    s.at = null;
    paint(s);
    mark(s);
  };
  /** Puts a text in the place of what is selected. */
  const put = (s: Sheet, text: string) => {
    keep(s);
    s.text.setRangeText(text, s.text.selectionStart, s.text.selectionEnd, 'end');
    changed(s);
  };
  /** One step back, or one forward again. */
  const turn = (s: Sheet, from: Then[], to: Then[]) => {
    const t = from.pop();
    if (!t) return;
    to.push(then(s));
    s.text.value = t.text;
    s.text.setSelectionRange(t.a, t.b);
    s.doing = { how: '', at: 0 };
    changed(s);
    reveal(s, t.text.slice(0, t.b).split('\n').length);
  };
  const reveal = (s: Sheet, line: number) => {
    const high = parseFloat(getComputedStyle(s.text).lineHeight);
    const top = (line - 1) * high;
    if (top < s.view.scrollTop + high || top > s.view.scrollTop + s.view.clientHeight - high * 3) s.view.scrollTop = Math.max(0, top - s.view.clientHeight / 3);
  };

  function sheet(path: string): Sheet {
    const name = path.slice(path.lastIndexOf('/') + 1);
    const old = tabs.querySelector<HTMLButtonElement>(`[data-file="${CSS.escape(name)}"]`);
    const tab = old && !sheets.has(path) && ![...sheets.values()].some((s) => s.tab === old) ? old : document.createElement('button');
    tab.type = 'button';
    tab.setAttribute('role', 'tab');
    tab.dataset.file = name;
    tab.textContent = name;
    if (tab !== old) tabs.append(tab);
    const view = document.createElement('div');
    view.className = 'sheet';
    view.setAttribute('role', 'tabpanel');
    view.setAttribute('aria-label', name);
    const lines = Object.assign(document.createElement('div'), { className: 'sheet-lines' });
    lines.setAttribute('aria-hidden', 'true');
    const body = Object.assign(document.createElement('div'), { className: 'sheet-body' });
    const shown = Object.assign(document.createElement('pre'), { className: 'sheet-shown' });
    shown.setAttribute('aria-hidden', 'true');
    const text = Object.assign(document.createElement('textarea'), { className: 'sheet-text', value: files.text(path) ?? '', spellcheck: false, wrap: 'off', autocapitalize: 'off' });
    text.setAttribute('autocomplete', 'off');
    text.setAttribute('aria-label', `${name}. Tab indents; Escape leaves the text.`);
    body.append(shown, text);
    view.append(lines, body);
    const s: Sheet = { path, tab, view, text, shown, lines, notes: [], stops: [], at: null, past: [], future: [], doing: { how: '', at: 0 } };
    text.addEventListener('beforeinput', (e) => {
      if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') e.preventDefault(), e.inputType === 'historyUndo' ? turn(s, s.past, s.future) : turn(s, s.future, s.past);
      // A word with the space after it is one step, and so is what is rubbed out in one go.
      else if (/^insert(Composition)?Text$/.test(e.inputType)) keep(s, 'type', /\S/.test(e.data ?? '') && /\s/.test(text.value[text.selectionStart - 1] ?? ' '));
      else keep(s, e.inputType === 'deleteContentBackward' ? 'rub' : '');
    });
    text.addEventListener('input', () => changed(s));
    // Who leaves it leaves the beginnings of the lines in sight.
    text.addEventListener('blur', () => view.scrollTo({ left: 0, behavior: calm() ? 'auto' : 'smooth' }));
    text.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      const { value, selectionStart: a, selectionEnd: b } = text;
      const begin = value.lastIndexOf('\n', a - 1) + 1;
      if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        const many = value.slice(a, b).includes('\n');
        if (!many && !e.shiftKey) return put(s, STEP.slice((a - begin) % STEP.length));
        // Several lines go in or out together.
        const end = value.indexOf('\n', Math.max(a, b - 1));
        const part = value.slice(begin, end < 0 ? value.length : end);
        const next = part.split('\n').map((l) => (e.shiftKey ? l.replace(/^( {1,4}|\t)/, '') : l && STEP + l)).join('\n');
        if (next === part) return;
        keep(s);
        text.setRangeText(next, begin, begin + part.length);
        changed(s);
        const by = next.length - part.length;
        many ? text.setSelectionRange(begin, begin + next.length) : text.setSelectionRange(Math.max(begin, a + by), Math.max(begin, b + by));
      } else if (e.key === 'Enter' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
        // A new line begins under the one before.
        e.preventDefault();
        put(s, `\n${/^[ \t]*/.exec(value.slice(begin, a))![0]}`);
      } else if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const key = e.key.toLowerCase();
        if (key === 'z') e.shiftKey ? turn(s, s.future, s.past) : turn(s, s.past, s.future);
        else if (key === 'y') turn(s, s.future, s.past);
        else if (key !== 's') return; // it is saved as it is typed
        e.preventDefault();
      }
    });
    lines.addEventListener('click', (e) => {
      const n = [...lines.children].indexOf(e.target as HTMLElement) + 1;
      if (n) stop(path, n);
    });
    tab.addEventListener('click', () => open(path));
    sheets.set(path, s);
    paint(s);
    return s;
  }

  function open(path: string, line?: number, focus = false): void {
    const s = sheets.get(path) ?? sheet(path);
    if (s !== now) {
      now = s;
      views.replaceChildren(s.view);
      for (const o of sheets.values()) o.tab.setAttribute('aria-selected', String(o === s)), (o.tab.tabIndex = o === s ? 0 : -1);
      mark(s);
    }
    if (line) {
      const at = s.text.value.split('\n').slice(0, line - 1).join('\n').length + (line > 1 ? 1 : 0);
      if (focus) s.text.setSelectionRange(at, at);
      reveal(s, line);
    }
    if (focus) s.text.focus({ preventScroll: true });
  }
  tabs.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!by) return;
    const all = [...sheets.values()];
    const to = all[(all.indexOf(now!) + by + all.length) % all.length];
    open(to.path);
    to.tab.focus();
  });

  files.listen((path, by) => {
    const s = sheets.get(path);
    if (!s || by === s) return;
    const text = files.text(path);
    if (text === null) {
      // The file is gone: so is its sheet.
      sheets.delete(path);
      s.tab.remove();
      if (now === s) {
        const other = [...sheets.keys()][0];
        if (other) open(other);
        else (now = null), views.replaceChildren(), (says.hidden = true);
      }
    } else if (text !== s.text.value) {
      keep(s);
      s.text.value = text;
      s.notes = [];
      paint(s);
      mark(s);
    }
  });

  return {
    open,
    wrong(path, notes) {
      for (const s of sheets.values()) if (s.notes.length && s.path !== path) (s.notes = []), mark(s);
      const s = sheets.get(path);
      if (!s) return;
      s.notes = notes;
      mark(s);
    },
    at(path, line, stops) {
      const s = sheets.get(path);
      if (!s) return;
      if (s.at === line && s.stops.join() === stops.join()) return;
      s.at = line;
      s.stops = stops;
      mark(s);
      if (line && s === now) reveal(s, line);
    },
    focus: () => now?.text.focus({ preventScroll: true }),
  };
}
