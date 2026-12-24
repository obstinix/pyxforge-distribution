// Finding things: pages, documentation, the app's commands, settings and shortcuts, and the packages of
// the graph. The index is one JSON file made at build time (src/pages/search.json.ts).
import { base } from './env';

export interface Entry {
  /** Kind, title, address, more words, key, and the words of its text, those it uses most first. */
  k: string;
  t: string;
  u: string;
  w?: string;
  x?: string;
  b?: string;
}
let index: Promise<Entry[]> | null = null;
/** The index, fetched once. Empty when it did not arrive: the next call asks again. */
export const entries = (): Promise<Entry[]> =>
  (index ??= fetch(`${base()}/search.json`)
    .then((r) => r.json() as Promise<Entry[]>)
    .catch(() => ((index = null), [])));

/** What the search control types by itself. Each has a good answer: see tests/search.test.ts. */
export const ASKED = ['boot sector', 'gdb', 'pyxforge.toml', 'breakpoint', 'qemu', 'terminal', 'git', 'kernel'];

/** The site's own pages come first, then what explains something, then the lists of what the app has. */
const WEIGHT: Record<string, number> = { Page: 1.25, CLI: 1.1, Command: 0.7, Setting: 0.7, Key: 0.7, Package: 0.8 };

/** How well an entry answers: 0 is not at all. Every word must be found. */
export function score(e: Pick<Entry, 't' | 'k' | 'w' | 'x' | 'b'>, words: string[]): number {
  const t = e.t.toLowerCase();
  const bare = t.replace(/^the /, '');
  const more = (e.w ?? '').toLowerCase();
  // A whole page of the documentation says more than one part of it.
  const part = e.k === 'Doc' && !!e.w?.startsWith('In ');
  let sum = 0;
  for (const q of words) {
    const safe = q.replace(/[^a-z0-9]/g, '\\$&');
    const text = e.b ? e.b.indexOf(` ${q}`) : -1;
    if (bare === q) sum += part ? 90 : 120;
    else if (t.startsWith(q) && /^(s|ing|ation)$/.test(t.slice(q.length))) sum += part ? 80 : 100;
    else if (new RegExp(`^${safe}(?![a-z0-9_])`).test(t)) sum += 62;
    else if (t.startsWith(q)) sum += 54;
    else if (new RegExp(`[^a-z0-9]${safe}`).test(t)) sum += 40;
    else if (e.x && q.length > 1 && e.x.toLowerCase().includes(q)) sum += 34;
    else if (t.includes(q)) sum += 22;
    else if (more.includes(q)) sum += 12;
    // The more a page uses a word, the more it is about it.
    else if (text >= 0) sum += 9 - (5 * text) / e.b!.length;
    else {
      // Letters in order, as in "stp" for "Set Up PyxForge": only for short titles.
      let i = 0;
      for (const c of t) if (c === q[i]) i++;
      if (i < q.length || q.length < 3 || e.b) return 0;
      sum += 3;
    }
  }
  return sum * (e.k === 'Doc' && !part ? 1.2 : (WEIGHT[e.k] ?? 1)) - t.length * 0.12;
}

/** Words that say nothing about what somebody looks for, as in "how do I stop at the first instruction". */
const FILLING = new Set('a an and are at be by can do does for from has have how i if in is it its me my of on or please should so that the there this to use using was what when where which who why will with would you your'.split(' '));
/** The words of a question that count: all of them, if it has no others. */
export function telling(typed: string): string[] {
  const words = typed.toLowerCase().split(/\s+/).map((w) => w.replace(/[?!,;]+$/, '')).filter(Boolean);
  const count = words.filter((w) => !FILLING.has(w));
  return count.length ? count : words;
}

/** The best answers to what was typed. Two commands can have one name and stand in one place: one is enough. */
export function find(all: Entry[], typed: string, most: number): Entry[] {
  const words = telling(typed);
  if (!words.length) return [];
  // Who types a whole title of several words means that one.
  const whole = typed.trim().toLowerCase();
  const phrase = whole.includes(' ');
  let best = all.map((e) => ({ e, s: score(e, words) + (phrase && e.t.toLowerCase() === whole ? 200 : 0) })).filter((x) => x.s > 0);
  // Nothing has all the words of a long question: then what has most of them, if that is more than half.
  if (!best.length && words.length > 2)
    best = all
      .map((e) => {
        const each = words.map((w) => score(e, [w])).filter((s) => s > 0);
        return { e, s: each.length > words.length / 2 ? each.length * 1000 + each.reduce((a, b) => a + b) : 0 };
      })
      .filter((x) => x.s > 0);
  best.sort((a, b) => b.s - a.s);
  return best.map((x) => x.e).filter((e, i, all) => all.findIndex((x) => x.t === e.t && x.u === e.u) === i).slice(0, most);
}

/** A title cut into parts, and which of them were typed: at the beginning of a word, or anywhere if they are nowhere else. */
export function marked(title: string, words: string[]): [part: string, typed: boolean][] {
  const low = title.toLowerCase();
  const on = new Array<boolean>(title.length).fill(false);
  for (const w of words) {
    if (w.length < 2 && words.length > 1) continue;
    let at = low.indexOf(w);
    for (let k = at; k >= 0; k = low.indexOf(w, k + 1)) if (k === 0 || !/[a-z0-9]/.test(low[k - 1])) { at = k; break; }
    if (at >= 0) on.fill(true, at, at + w.length);
  }
  const out: [string, boolean][] = [];
  for (let i = 0; i < title.length; i++) {
    const last = out[out.length - 1];
    if (last && last[1] === on[i]) last[0] += title[i];
    else out.push([title[i], on[i]]);
  }
  return out;
}
