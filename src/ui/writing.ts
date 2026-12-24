// What somebody types into the search, written across the picture behind the page in huge letters. The letters
// are not drawn: they are kept as cells, with six points in each, and say how much of a point a letter covers;
// src/ui/ascii.ts chooses characters for that. From one text to the next every cell finds its own way, so
// letters come out of the picture and dissolve back into it, and can be caught at any moment.

/** Where on the screen there is room for the letters, in CSS pixels. */
export interface Room {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export interface Laid {
  /** The size of the letters, how much taller than wide they are drawn, and the lines: where each begins, on its baseline. */
  size: number;
  tall: number;
  lines: { text: string; x: number; y: number }[];
  /** The lower left corner of the cursor. */
  caret: { x: number; y: number };
}

/** The letters, in heights of a line: how wide a text is, and how high a small letter without a stem. */
export interface Face {
  wide: (s: string) => number;
  x: number;
}

/** Texts up to these lengths have one size: typing on adds letters and leaves the others where they are. */
const STEPS = [4, 7, 11, 16, 22, 30, 40, 60];
const step = (n: number) => STEPS.find((s) => s >= n) ?? STEPS[STEPS.length - 1];
/** In heights of the letters: how wide one is on average, how far lines are apart, how high the first reaches. */
const WIDE = 0.43;
const LEAD = 0.9;
const RISE = 0.76;
const DROP = 0.24;
/** Letters that are narrow for the room are drawn taller, like wood type on a poster: up to this much. */
const TALL = 1.5;
/** The cursor: how wide and how high, and how far from the last letter. */
export const CARET = { wide: 0.4, high: 0.74, gap: 0.07 };
const TAIL = CARET.wide + CARET.gap;

/** Breaks a text into lines that are no wider than `most`: between words, or anywhere when that is the only way. */
function lines(text: string, most: number, wide: (s: string) => number, anywhere: boolean): string[] {
  const out = [''];
  for (const part of anywhere ? [...text] : text.split(/(?<= )/)) {
    const last = out[out.length - 1];
    if (last && wide((last + part).trimEnd()) > most) out.push(part.trimStart());
    else out[out.length - 1] = last + part;
  }
  return out;
}

/**
 * Sets a text as large as the room allows, in one line or in several. No DOM in here.
 * @param cell the size of a cell of the picture: the letters stand on whole cells
 * @param as for how many letters the size is chosen: more than there are while somebody erases, so that the
 *   others stay where they stand
 */
export function lay(text: string, room: Room, { wide, x }: Face, [cw, ch]: [number, number], as = text.length): Laid {
  const [W, H] = [room.right - room.left, room.bottom - room.top];
  const word = Math.max(1, ...text.split(' ').map((w) => w.length));
  const high = (rows: string[]) => RISE + DROP + (rows.length - 1) * LEAD;
  let best: { size: number; tall: number; worth: number; rows: string[] } = { size: 0, tall: 1, worth: 0, rows: [''] };
  for (const anywhere of [false, true])
    for (let n = 1; n <= 4; n++) {
      const columns = Math.max(Math.ceil(step(Math.max(as, text.length)) / n), anywhere ? 1 : step(word));
      let size = Math.min(W / (columns * WIDE + TAIL), H / (RISE + DROP + (n - 1) * LEAD));
      let rows = lines(text, W / size - TAIL, wide, anywhere);
      // Wide letters, or words that break badly: a little smaller until it fits.
      for (let k = 0; k < 60 && (rows.length > n || rows.some((r) => wide(r) > W / size - TAIL)); k++) {
        size *= 0.96;
        rows = lines(text, W / size - TAIL, wide, anywhere);
      }
      const tall = Math.min(TALL, H / (high(rows) * size));
      // A word that is torn apart has to be worth it.
      const worth = size * Math.sqrt(tall) * (anywhere && rows.length > 1 ? 0.7 : 1);
      if (rows.length <= n && worth > best.worth * 1.001) best = { size, tall, worth, rows };
    }
  const { size, rows } = best;
  // Letters are only clear when they are a whole number of cells high, and stand on whole cells.
  const cells = (size * best.tall * x) / ch;
  const tall = cells > 2 ? (Math.floor(cells + 0.1) * ch) / (size * x) : best.tall;
  // It stands in the middle of the room's height, on the left, like everything that is typed.
  const first = room.top + (H - high(rows) * size * tall) / 2 + RISE * size * tall;
  const out = rows.map((t, i) => ({ text: t, x: Math.round(room.left / cw) * cw, y: Math.round((first + i * LEAD * size * tall) / ch) * ch }));
  const end = out[out.length - 1];
  return { size, tall, lines: out, caret: { x: end.x + (end.text ? wide(end.text) + CARET.gap : 0) * size, y: end.y } };
}

const POINTS = 6; // two across, three down

export class Writing {
  /** Two numbers for each point: how much of it a letter covers, and how much the cursor. Row by row, for a texture. */
  data = new Uint8Array(0);
  /** True when `data` is not what it was. */
  fresh = false;
  text = '';
  /** The most letters there were since this text was begun, and the size they are written in. */
  private most = 0;
  private large = 0;
  /** True while there is a room for letters, also when nothing is typed yet. */
  get here(): boolean {
    return !!this.room;
  }
  /** The size of the texture. */
  size: [number, number] = [0, 0];
  /** How high the letters are, in cells: small ones are clearer when they are solid. */
  get high(): number {
    return this.large / this.cell[1];
  }
  private cols = 0;
  private rows = 0;
  private cell: [number, number] = [9, 16];
  private room: Room | null = null;
  private goal = new Uint8Array(0);
  private now = new Float32Array(0);
  /** For each cell on its way: how long it still waits, and how fast it goes. */
  private wait = new Float32Array(0);
  private pace = new Float32Array(0);
  private busy: number[] = [];
  /** The cells of the cursor. It does not blink: at this size that would be a lamp. */
  private caret: number[] = [];
  private canvas = document.createElement('canvas');

  /** @param font the letters: a CSS font without its size, as in `['600', '"PF Display"']` */
  constructor(private font: [weight: string, family: string], private calm: () => boolean) {}

  /** The grid of cells has changed: everything is where it belongs at once. */
  grid(cols: number, rows: number, cell: [number, number]): void {
    if (cols === this.cols && rows === this.rows && cell[0] === this.cell[0] && cell[1] === this.cell[1]) return;
    [this.cols, this.rows, this.cell] = [cols, rows, cell];
    this.size = [cols * 2, rows * 3];
    const n = cols * rows;
    this.data = new Uint8Array(n * POINTS * 2);
    this.goal = new Uint8Array(n * POINTS);
    this.now = new Float32Array(n * POINTS);
    this.wait = new Float32Array(n);
    this.pace = new Float32Array(n);
    this.busy = [];
    this.caret = [];
    this.fresh = true;
    if (this.room) this.write(this.text, this.room, true);
  }

  /** Writes a text into a room, or with no room nothing at all. */
  write(text: string, room: Room | null, at_once = this.calm()): void {
    // Typed on, or erased from the end: it is still the same text.
    const same = !!text && !!this.text && (text.startsWith(this.text) || this.text.startsWith(text));
    this.most = Math.max(same ? this.most : 0, text.length);
    this.text = text;
    this.room = room;
    if (!this.cols) return;
    const before = this.goal;
    const next = new Uint8Array(before.length);
    this.show(0);
    this.caret = [];
    const was = this.large;
    this.large = room && room.bottom - room.top > 40 ? this.paint(text, room, next) : 0;
    this.goal = next;
    // Another size: everything changes at once, or two sizes would stand in each other.
    const swift = !room || (was > 0 && this.large !== was);
    // New letters are written from left to right, old ones go here and there.
    const [more, less] = this.changed(before, next);
    let [from, to] = [Infinity, 0];
    for (const i of more) [from, to] = [Math.min(from, i % this.cols), Math.max(to, i % this.cols)];
    for (const i of more) this.start(i, swift ? 0.07 * Math.random() : (0.1 * ((i % this.cols) - from)) / Math.max(1, to - from) + 0.06 * Math.random(), swift ? 14 : 11);
    // When all of it goes, the page is waiting to come back.
    for (const i of less) this.start(i, (swift ? 0.08 : 0.3) * Math.random(), swift ? 14 : 5);
    this.show(255);
    if (at_once) {
      for (let k = 0; k < next.length; k++) this.now[k] = next[k] / 255;
      this.pace.fill(0);
      this.busy = [];
      this.copy();
    }
    this.fresh = true;
  }

  /** The cells that get more than they had, and those that get less. */
  private changed(a: Uint8Array, b: Uint8Array): [more: number[], less: number[]] {
    const out: [number[], number[]] = [[], []];
    for (let i = 0; i < a.length; i += POINTS) {
      let [up, down] = [0, 0];
      for (let k = i; k < i + POINTS; k++) b[k] > a[k] ? (up += b[k] - a[k]) : (down += a[k] - b[k]);
      if (up + down) out[up >= down ? 0 : 1].push(i / POINTS);
    }
    return out;
  }
  private start(i: number, wait: number, pace: number): void {
    if (!this.pace[i]) this.busy.push(i);
    this.wait[i] = wait;
    this.pace[i] = pace;
  }

  /** Draws the letters small, one pixel for each point, and only where there is room. Returns their size. */
  private paint(text: string, room: Room, out: Uint8Array): number {
    const { cols, rows, canvas, font } = this;
    const [cw, ch] = this.cell;
    const [top, end] = [Math.max(0, Math.floor(room.top / ch) - 2), Math.min(rows, Math.ceil(room.bottom / ch) + 2)];
    [canvas.width, canvas.height] = [cols * 2, (end - top) * 3];
    const g = canvas.getContext('2d', { willReadFrequently: true })!;
    const set = (px: number) => (g.font = `${font[0]} ${px}px ${font[1]}, serif`);
    set(100);
    const known = new Map<string, number>();
    const wide = (s: string) => {
      const w = known.get(s) ?? g.measureText(s).width / 100;
      known.set(s, w);
      return w;
    };
    const laid = lay(text, room, { wide, x: g.measureText('x').actualBoundingBoxAscent / 100 }, this.cell, this.most);
    set(laid.size);
    g.fillStyle = '#fff';
    for (const l of laid.lines) {
      g.setTransform(2 / cw, 0, 0, (3 / ch) * laid.tall, (l.x * 2) / cw, ((l.y - top * ch) * 3) / ch);
      g.fillText(l.text, 0, 0);
    }
    const px = g.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let y = 0; y < canvas.height; y++)
      for (let x = 0; x < canvas.width; x++) {
        const much = px[(y * canvas.width + x) * 4 + 3];
        if (much) out[((top + Math.floor(y / 3)) * cols + (x >> 1)) * POINTS + (x & 1) * 3 + (y % 3)] = much;
      }
    // The cursor is a block of whole cells.
    const { x, y } = laid.caret;
    const c0 = Math.round(x / cw);
    const c1 = Math.max(c0 + 1, Math.round((x + CARET.wide * laid.size) / cw));
    const r1 = Math.round(y / ch);
    const r0 = Math.min(r1 - 1, Math.round((y - CARET.high * laid.size * laid.tall) / ch));
    for (let r = Math.max(0, r0); r < Math.min(rows, r1); r++) for (let c = Math.max(0, c0); c < Math.min(cols, c1); c++) this.caret.push(r * cols + c);
    return laid.size * laid.tall;
  }

  private show(much: number): void {
    for (const i of this.caret) for (let k = 0; k < POINTS; k++) this.data[this.place(i, k) + 1] = much;
  }
  /** Where a point of a cell is in the texture. */
  private place(i: number, k: number): number {
    const [c, r] = [i % this.cols, Math.floor(i / this.cols)];
    return ((r * 3 + (k % 3)) * this.cols * 2 + c * 2 + (k > 2 ? 1 : 0)) * 2;
  }
  private copy(): void {
    for (let i = 0; i < this.wait.length; i++) for (let k = 0; k < POINTS; k++) this.data[this.place(i, k)] = this.goal[i * POINTS + k];
  }

  /** Moves on by some seconds. True while letters are on their way. */
  step(dt: number): boolean {
    if (!this.busy.length) return false;
    this.busy = this.busy.filter((i) => {
      if ((this.wait[i] -= dt) > 0) return true;
      const by = this.pace[i] * dt;
      let there = true;
      for (let k = 0; k < POINTS; k++) {
        const j = i * POINTS + k;
        const d = this.goal[j] / 255 - this.now[j];
        this.now[j] += Math.max(-by, Math.min(by, d));
        if (Math.abs(d) > by) there = false;
        this.data[this.place(i, k)] = Math.round(this.now[j] * 255);
      }
      if (there) this.pace[i] = 0;
      return !there;
    });
    this.fresh = true;
    return true;
  }
}
