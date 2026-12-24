// This page as what it is: in Source the lines of its HTML, in Binary the bytes, each at its address.
// The number over a heading in Binary is where that heading starts in this file (scripts/postbuild.mjs
// writes it), so it can be looked up here. Only the rows in view are ever made.
import { calm, say, theme } from './env';

const ROW = 22;
const hex = (n: number, w = 2) => n.toString(16).padStart(w, '0');

let file: Promise<Uint8Array> | null = null;
const load = () => (file ??= fetch(location.pathname, { headers: { accept: 'text/html' } }).then(async (r) => (r.ok ? new Uint8Array(await r.arrayBuffer()) : Promise.reject(new Error(String(r.status))))));

export async function showBytes(at = 0): Promise<void> {
  if (document.querySelector('dialog[open]')) return;
  let bytes: Uint8Array;
  try {
    bytes = await load();
  } catch {
    file = null;
    return say('This page could not be read again.');
  }
  const back = document.activeElement as HTMLElement | null;
  const binary = theme() === 'binary';
  // Lines for reading: the file has none, so one starts with every tag.
  const lines: { at: number; text: string }[] = [];
  if (!binary) {
    const text = new TextDecoder().decode(bytes);
    const enc = new TextEncoder();
    let pos = 0;
    for (const part of text.split(/(?<=>)(?=<[^/])|\n/)) {
      lines.push({ at: pos, text: part });
      pos += enc.encode(part).length;
    }
  }
  const count = binary ? Math.ceil(bytes.length / 16) : lines.length;

  const d = document.createElement('dialog');
  d.className = 'bytes pane';
  d.setAttribute('aria-label', binary ? 'The bytes of this page' : 'The source of this page');
  const bar = document.createElement('div');
  bar.className = 'pane-bar';
  const name = Object.assign(document.createElement('span'), { className: 'pane-name', textContent: location.pathname.split('/').at(-1) || 'index.html' });
  const note = Object.assign(document.createElement('span'), { className: 'note', textContent: binary ? `${bytes.length.toLocaleString('en')} bytes, as your browser received them` : `${bytes.length.toLocaleString('en')} bytes, shown with a line for every tag` });
  const close = Object.assign(document.createElement('button'), { type: 'button', className: 'push', textContent: 'Close' });
  close.addEventListener('click', () => d.close());
  bar.append(name, note, close);
  const box = document.createElement('div');
  box.className = 'bytes-box';
  box.tabIndex = 0;
  box.setAttribute('role', 'region');
  box.setAttribute('aria-label', d.getAttribute('aria-label')!);
  const all = document.createElement('div');
  all.style.height = `${count * ROW}px`;
  const seen = document.createElement('pre');
  all.append(seen);
  box.append(all);
  d.append(bar, box);

  const mark = binary ? Math.floor(at / 16) : 0;
  let first = -1;
  const draw = () => {
    const from = Math.max(0, Math.floor(box.scrollTop / ROW) - 6);
    if (from === first) return;
    first = from;
    const to = Math.min(count, from + Math.ceil(box.clientHeight / ROW) + 14);
    seen.style.translate = `0 ${from * ROW}px`;
    seen.replaceChildren(
      ...Array.from({ length: to - from }, (_, k) => {
        const n = from + k;
        const row = document.createElement('div');
        if (binary && at && n === mark) row.className = 'is-now';
        const add = (cls: string, text: string) => row.append(Object.assign(document.createElement('span'), { className: cls, textContent: text }));
        if (binary) {
          const part = bytes.slice(n * 16, n * 16 + 16);
          add('t-com', hex(n * 16, 5));
          add('', [...part].map((b, i) => hex(b) + (i === 7 ? ' ' : '')).join(' ').padEnd(49));
          add('t-str', [...part].map((b) => (b > 31 && b < 127 ? String.fromCharCode(b) : '·')).join(''));
        } else {
          add('t-com', String(n + 1).padStart(5));
          const m = lines[n].text.match(/^(<[!/]?[\w-]*)?([\s\S]*)$/)!;
          add('t-key', m[1] ?? '');
          // Attributes, their values, and the text between tags.
          for (const [, key, value, rest] of m[2].slice(0, 400).matchAll(/([\w:-]+(?=="))|("[^"]*"?)|([^"\w]+|\w+)/g)) add(key ? 't-num' : value ? 't-str' : '', key ?? value ?? rest);
        }
        return row;
      }),
    );
  };
  box.addEventListener('scroll', draw, { passive: true });
  d.addEventListener('click', (e) => e.target === d && d.close());
  d.addEventListener('close', () => {
    d.remove();
    if (back?.isConnected) back.focus({ preventScroll: true });
  });
  document.body.append(d);
  d.showModal();
  if (binary && at) box.scrollTo({ top: Math.max(0, mark * ROW - box.clientHeight / 3), behavior: calm() ? 'instant' : 'auto' });
  draw();
  box.focus();
}
