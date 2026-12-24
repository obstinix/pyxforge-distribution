// Finding things: pages, documentation, the app's commands, settings and shortcuts, and the packages of
// the graph. The index is one JSON file made at build time (src/pages/search.json.ts).
import { base } from './env';

export interface Entry {
  /** Kind, title, address, more words, key. */
  k: string;
  t: string;
  u: string;
  w?: string;
  x?: string;
}
let index: Promise<Entry[]> | null = null;
/** The index, fetched once. Empty when it did not arrive: the next call asks again. */
export const entries = (): Promise<Entry[]> =>
  (index ??= fetch(`${base()}/search.json`)
    .then((r) => r.json() as Promise<Entry[]>)
    .catch(() => ((index = null), [])));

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
  return sum * (e.k === 'Page' ? 1.25 : 1) - t.length * 0.12;
}
