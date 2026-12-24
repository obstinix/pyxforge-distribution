// The window of the terminal. There is no field to type into: a click anywhere puts the cursor at the prompt.
// A text box nobody sees takes the keys, so that typing, pasting, undoing, and the keyboards of phones and of
// other languages work as everywhere; what is in it is shown as the last line of the terminal.
import type { Kind, Shell } from '../panels/shell';
import { $, say } from '../ui/env';

/** Lines that are kept. */
const MOST = 3000;

export interface Terminal {
  print: (text: string, kind?: Kind) => void;
  write: (text: string) => void;
  clear: () => void;
  columns: () => number;
  focus: () => void;
  /** Types a line and runs it. */
  run: (line: string) => void;
}

/** @param go opens a place such as boot.asm:21 in the editor */
export function mountTerminal(root: HTMLElement, go: (file: string, line: number) => void): { terminal: Terminal; use: (s: Shell) => void } {
  const out = $('[data-out]', root)!;
  const line = $('[data-line]', root)!;
  const prompt = $('[data-prompt]', root)!;
  const keys = $<HTMLTextAreaElement>('textarea', root)!;
  const [before, cursor, after] = ['before', 'cursor', 'after'].map((n) => $(`[data-${n}]`, line)!);
  const note = $('[data-copied]', root)!;
  let shell: Shell;
  let busy = false;
  /** The end of a line that has not come to its end yet. */
  let open: HTMLElement | null = null;
  let place = 0; // in the history: its length is the line being typed
  let draft = '';
  let queue: string[] = [];
  /** Links that stop what is running. */
  let stops: HTMLElement[] = [];

  const bottom = () => (root.scrollTop = root.scrollHeight);
  const add = (text: string, kind: string): HTMLElement => {
    const el = document.createElement('div');
    el.className = `t-${kind}`;
    // Places in files lead there, and what says how to stop it does it.
    let at = 0;
    for (const m of text.matchAll(/([\w./-]+\.(?:asm|inc|toml|lst|txt)):(\d+)|Ctrl\+C stops it/g)) {
      el.append(text.slice(at, m.index));
      const a = document.createElement('a');
      a.href = '#desk';
      a.textContent = m[0];
      a.draggable = false;
      a.addEventListener('click', (e) => {
        e.preventDefault();
        m[1] ? go(m[1], Number(m[2])) : interrupt();
      });
      if (!m[1]) stops.push(a);
      el.append(a);
      at = m.index + m[0].length;
    }
    el.append(text.slice(at));
    if (!text) el.append('\n');
    out.append(el);
    while (out.childElementCount > MOST) out.firstElementChild!.remove();
    return el;
  };
  const terminal: Terminal = {
    print(text, kind = 'out') {
      open = null;
      for (const l of text.split('\n')) add(l, kind);
      bottom();
    },
    write(text) {
      for (const c of text.replace(/\r/g, '').split(/(\n)/)) {
        if (c === '\n') open = open ? null : (add('', 'out'), null);
        else if (c) {
          open ??= add('', 'out');
          if (open.textContent === '\n') open.textContent = '';
          open.append(c);
        }
      }
      bottom();
    },
    clear() {
      out.replaceChildren();
      open = null;
    },
    columns: () => Math.floor(line.clientWidth / cursor.getBoundingClientRect().width),
    focus: () => keys.focus({ preventScroll: true }),
    run(l) {
      queue.push(l);
      void next();
    },
  };

  /** Shows the line as it is in the box: what is before the cursor, under it, and after it. */
  const show = () => {
    const { value, selectionStart, selectionEnd } = keys;
    const [from, to] = [selectionStart ?? 0, selectionEnd ?? 0];
    // While something runs only the cursor stands there; what is typed waits.
    prompt.textContent = busy ? '' : shell.prompt;
    before.replaceChildren(value.slice(0, from));
    if (to > from) before.append(Object.assign(document.createElement('mark'), { textContent: value.slice(from, to) }));
    cursor.textContent = value[to] ?? ' ';
    after.textContent = value.slice(to + 1);
    // The box is where the cursor is: there the windows of input methods open.
    keys.style.transform = `translate(${cursor.offsetLeft}px, ${cursor.offsetTop}px)`;
    for (const a of cursor.getAnimations()) a.currentTime = 0;
  };
  const set = (text: string, at = text.length) => {
    keys.value = text;
    keys.setSelectionRange(at, at);
    show();
    bottom();
  };

  async function next(): Promise<void> {
    if (busy) return;
    while (queue.length) {
      const l = queue.shift()!;
      const el = add(l, 'in');
      el.prepend(Object.assign(document.createElement('span'), { className: 'prompt', textContent: shell.prompt }));
      busy = true;
      show();
      bottom();
      await shell.run(l);
      open = null;
      busy = false;
      for (const a of stops) a.replaceWith(a.textContent!);
      stops = [];
      place = shell.history.length;
      show();
      bottom();
    }
  }
  const enter = () => {
    const l = keys.value;
    set('');
    draft = '';
    if (busy) return;
    terminal.run(l);
  };
  const interrupt = () => {
    if (shell.interrupt()) return;
    if (busy) return;
    add(`${keys.value}^C`, 'in').prepend(Object.assign(document.createElement('span'), { className: 'prompt', textContent: shell.prompt }));
    place = shell.history.length;
    set('');
  };
  const complete = () => {
    const at = keys.selectionEnd ?? 0;
    const { from, all } = shell.complete(keys.value, at);
    if (!all.length) return;
    const word = keys.value.slice(from, at);
    let same = all[0];
    for (const a of all) while (!a.startsWith(same)) same = same.slice(0, -1);
    if (same.length > word.length) set(keys.value.slice(0, from) + same + keys.value.slice(at), from + same.length);
    else if (all.length > 1) {
      add(keys.value, 'in').prepend(Object.assign(document.createElement('span'), { className: 'prompt', textContent: shell.prompt }));
      add(all.map((a) => a.trimEnd().replace(/^.*\/(?=[^/]+\/?$)/, '')).join('  '), 'out');
      bottom();
    }
  };
  const recall = (by: number) => {
    const { history } = shell;
    if (place === history.length) draft = keys.value;
    const to = Math.max(0, Math.min(history.length, place + by));
    if (to === place) return;
    place = to;
    set(place === history.length ? draft : history[place]);
  };

  const chosen = () => {
    const s = getSelection();
    return s && !s.isCollapsed && root.contains(s.anchorNode) ? s.toString() : '';
  };
  let copied = 0;
  /** What is selected is copied, as in most terminals. */
  const copy = () => {
    const text = chosen();
    if (!text) return false;
    void navigator.clipboard?.writeText(text).then(
      () => {
        note.hidden = false;
        say('Copied.');
        clearTimeout(copied);
        copied = window.setTimeout(() => (note.hidden = true), 1400);
      },
      () => {},
    );
    return true;
  };

  keys.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const ctrl = (e.ctrlKey || e.metaKey) && !e.altKey;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const stop = () => e.preventDefault();
    if (key === 'Enter') stop(), enter();
    else if (key === 'ArrowUp') stop(), recall(-1);
    else if (key === 'ArrowDown') stop(), recall(1);
    else if (key === 'Tab' && !e.shiftKey && !ctrl) stop(), complete();
    else if (key === 'PageUp' || key === 'PageDown') stop(), root.scrollBy({ top: (key === 'PageUp' ? -0.9 : 0.9) * root.clientHeight });
    else if (e.ctrlKey && key === 'c' && keys.selectionStart === keys.selectionEnd) stop(), interrupt();
    else if (e.ctrlKey && key === 'l') stop(), terminal.clear();
    else if (e.ctrlKey && key === 'u') stop(), set(keys.value.slice(keys.selectionEnd ?? 0), 0);
    // The browser would take back what was typed last anywhere on the page.
    else if (ctrl && (key === 'z' || key === 'y')) stop();
  });
  keys.addEventListener('beforeinput', (e) => {
    // The return key of some phones only tells that a line is to end.
    if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') e.preventDefault(), enter();
  });
  keys.addEventListener('paste', (e) => {
    const text = e.clipboardData?.getData('text').replace(/\r\n?/g, '\n') ?? '';
    if (!text.includes('\n')) return;
    // Every whole line is a command, as if it was typed.
    e.preventDefault();
    const [a, b] = [keys.selectionStart ?? 0, keys.selectionEnd ?? 0];
    const lines = (keys.value.slice(0, a) + text + keys.value.slice(b)).split('\n');
    set(lines.pop()!);
    queue.push(...lines.filter((l) => l.trim()).slice(0, 200));
    void next();
  });
  for (const kind of ['input', 'focus', 'select', 'keyup']) keys.addEventListener(kind, () => shell && show());
  document.addEventListener('selectionchange', () => document.activeElement === keys && shell && show());

  // A click puts the cursor at the prompt; selecting text copies it and leaves it selected. The next key
  // goes to the prompt all the same.
  const done = (e: MouseEvent) => {
    if ((e.target as Element).closest?.('a')) return;
    // At once: the keyboard of a phone comes only as the answer to a finger.
    if (!chosen()) return terminal.focus();
    // A click on what is selected takes the selection away, but only after this.
    setTimeout(() => (copy() ? root.focus({ preventScroll: true }) : terminal.focus()));
  };
  root.addEventListener('mousedown', (e) => e.button || addEventListener('mouseup', done, { once: true }));
  root.addEventListener('keydown', (e) => {
    if (e.target === keys || e.key === 'Escape' || e.key === 'Tab' || e.key === 'Shift') return;
    if (e.target !== root) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && copy()) return e.preventDefault(), getSelection()?.removeAllRanges();
    if (e.ctrlKey || e.metaKey || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;
    // The page has keys of its own, such as the slash.
    e.stopPropagation();
    terminal.focus();
  });

  return {
    terminal,
    use(s) {
      shell = s;
      place = s.history.length;
      show();
    },
  };
}
