// The outline of the drawer, from the shut tab to the open sheet: always the same line. No DOM in here.
/** The tab, and the corners: hollow where it joins an edge, round where it ends. */
export const HOLLOW = 13;
const ROUND = 14;

/** One closed line around the sheet and the tab below it. `w` and `h` are the sheet's, `tw` and `th` the tab's. */
export function outline(cx: number, w: number, h: number, tw: number, th: number): string {
  const y = Math.max(0, h);
  // While it is shut the sheet is nothing but the hollow corners of the tab.
  const half = Math.max(w / 2, tw / 2 + HOLLOW);
  const r = Math.min(ROUND + 6, y / 2);
  const c = Math.min(HOLLOW, y / 2);
  const [l, m] = [cx - half, cx - tw / 2];
  const side = (s: 1 | -1) => (x: number) => (s > 0 ? x : 2 * cx - x);
  const a = side(1);
  const b = side(-1);
  const f = (...p: number[]) => p.map((v) => +v.toFixed(2)).join(' ');
  const arc = (rad: number, sweep: 0 | 1, x: number, yy: number) => (rad < 0.05 ? `L${f(x, yy)}` : `A${f(rad, rad)} 0 0 ${sweep} ${f(x, yy)}`);
  return [
    `M${f(a(l - c), 0)}`,
    arc(c, 1, a(l), c),
    `L${f(a(l), y - r)}`,
    arc(r, 0, a(l + r), y),
    `L${f(Math.min(a(m - HOLLOW), cx), y)}`,
    arc(HOLLOW, 1, a(m), y + HOLLOW),
    `L${f(a(m), y + th - ROUND)}`,
    arc(ROUND, 0, a(m + ROUND), y + th),
    `L${f(b(m + ROUND), y + th)}`,
    arc(ROUND, 0, b(m), y + th - ROUND),
    `L${f(b(m), y + HOLLOW)}`,
    arc(HOLLOW, 1, b(m - HOLLOW), y),
    `L${f(b(l + r), y)}`,
    arc(r, 0, b(l), y - r),
    `L${f(b(l), c)}`,
    arc(c, 1, b(l - c), 0),
    'Z',
  ].join('');
}
