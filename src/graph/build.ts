// Turns the graph data into what the graphics card draws: where each sheet stands in its package, and
// one 8-byte record per character.
import { glyph } from '../gl/atlas';
import type { Vec3 } from '../gl/gl';
import type { GraphData, SheetData } from './types';

export const CH = 0.27; // height of a line of text on a sheet
export const CW = CH * 0.465;
const SHEET_COLS = 52;
export const SHEET_ROWS = 20;
export const SHEET_W = SHEET_COLS * CW + 0.6;
export const SHEET_H = SHEET_ROWS * CH + 1.05;

/** How far each sheet of a stack stands beside the one in front of it, to the right and up. */
export const STEP = 0.62;

const TITLE_ROW = 255;

export interface SheetPlace {
  node: number;
  file: number;
  x: number;
  y: number;
  z: number;
  scale: number;
  yaw: number;
  thick: number;
  /** Who stands close: 1 a sheet in front, 2 one behind, 4 the others of a drum. */
  beside: number;
  /** How much of a full sheet its text needs. */
  long: number;
}

export interface Built {
  sheets: SheetPlace[];
  /** First sheet of each package. */
  firstSheet: number[];
  chars: ArrayBuffer;
  /** Range of character records per package. */
  range: [from: number, count: number][];
  /** For each line of each sheet, its title first: where it begins and ends, how full it is, and how much of
      it is a comment. From afar text is drawn from this, as lines of grey. */
  rows: Uint8Array<ArrayBuffer>;
  boxes: Box[];
}

/** A few files are a stack with the largest in front; many are a drum around the centre. */
function place(files: number, file: number): Omit<SheetPlace, 'node' | 'file' | 'long'> {
  if (files <= 8) {
    const k = file - (files - 1) / 2;
    return { x: -k * STEP, y: -k * STEP, z: k * 1.25, scale: 1, yaw: 0, thick: files > 1 ? 1 : 1.8, beside: Number(file < files - 1) + 2 * Number(file > 0) };
  }
  const rows = Math.max(2, Math.round(Math.sqrt(files / 2.3)));
  const cols = Math.ceil(files / rows);
  const scale = files > 60 ? 0.62 : 0.58;
  const radius = (cols * 7.6 * scale) / (2 * Math.PI);
  const col = Math.floor(file / rows);
  const row = file % rows;
  // Each column is turned and raised a little against the next: a drum, not a grid.
  const a = ((col + (row % 2) * 0.08) / cols) * Math.PI * 2;
  return { x: Math.sin(a) * radius, z: Math.cos(a) * radius, y: ((rows - 1) / 2 - row) * 7 * scale + Math.sin(a * 3) * 0.35, scale, yaw: a, thick: 1.4, beside: 4 };
}

/** The box a package fills: its middle, from the middle of the package, and half its size. */
export interface Box {
  at: Vec3;
  half: Vec3;
}
export function boxOf(slabs: SheetPlace[]): Box {
  // A drum is round: a box a little narrower than it is wide.
  const around = slabs[0].beside & 4;
  const reach = (s: SheetPlace) => (around ? (Math.hypot(s.x, s.z) + 0.2) * 0.92 : 0);
  const low = (f: (s: SheetPlace) => number) => Math.min(...slabs.map(f));
  const high = (f: (s: SheetPlace) => number) => Math.max(...slabs.map(f));
  const from = [low((s) => (around ? -reach(s) : s.x - SHEET_W / 2)), low((s) => s.y + (SHEET_H / 2 - SHEET_H * s.long) * s.scale), low((s) => (around ? -reach(s) : s.z - s.thick))];
  const to = [high((s) => (around ? reach(s) : s.x + SHEET_W / 2)), high((s) => s.y + (SHEET_H / 2) * s.scale), high((s) => (around ? reach(s) : s.z))];
  return { at: from.map((v, k) => (v + to[k]) / 2) as Vec3, half: from.map((v, k) => (to[k] - v) / 2) as Vec3 };
}

/** Bytes of a character: its sheet (2), column, row, character, kind, and two spare. */
export const RECORD = 8;

export const pause = () => new Promise<void>((r) => setTimeout(r));

/** Builds the records package by package, giving way to the page every few milliseconds. */
export async function build(graph: GraphData, data: SheetData): Promise<Built> {
  const sheets: SheetPlace[] = [];
  const firstSheet: number[] = [];
  const range: Built['range'] = [];
  // Records grow in one buffer, written once and then swapped about.
  let room = 160000;
  let bytes = new Uint8Array(room * RECORD);
  let n = 0;
  const rows = new Uint8Array(graph.totals.files * (SHEET_ROWS + 1) * 4);
  let began = performance.now();
  const put = (sheet: number, col: number, row: number, g: number, kind: number) => {
    if (n === room) {
      const more = new Uint8Array((room *= 2) * RECORD);
      more.set(bytes);
      bytes = more;
    }
    const o = n++ * RECORD;
    bytes[o] = sheet & 255;
    bytes[o + 1] = sheet >> 8;
    bytes[o + 2] = col;
    bytes[o + 3] = row;
    bytes[o + 4] = g;
    bytes[o + 5] = kind;
  };
  for (let node = 0; node < graph.nodes.length; node++) {
    const files = graph.nodes[node].files;
    firstSheet.push(sheets.length);
    const from = n;
    for (let file = 0; file < files.length; file++) {
      if (performance.now() - began > 7) {
        await pause();
        began = performance.now();
      }
      const id = sheets.length;
      const s = data.sheets[node][file];
      const lines = Array.from({ length: SHEET_ROWS + 1 }, () => ({ from: SHEET_COLS, to: 0, full: 0, said: 0 }));
      const line = (row: number, col: number, kind: number) => {
        const l = lines[row];
        l.from = Math.min(l.from, col);
        l.to = Math.max(l.to, col + 1);
        l.full++;
        l.said += Number(kind === 1);
      };
      for (let i = 0, col = 0, row = 0; i < s.t.length; i++) {
        const ch = s.t[i];
        if (ch === '\n') {
          col = 0;
          row++;
          continue;
        }
        if (ch !== ' ' && col < SHEET_COLS && row < SHEET_ROWS) {
          const kind = s.c.charCodeAt(i) - 48;
          put(id, col, row, glyph(ch), kind);
          line(row + 1, col, kind);
        }
        col++;
      }
      const title = files[file][0].slice(0, 40);
      for (let i = 0; i < title.length; i++) (put(id, i, TITLE_ROW, glyph(title[i]), 5), line(0, i, 5));
      lines.forEach((l, k) => l.full && rows.set([l.from, l.to, (l.full / (l.to - l.from)) * 255, (l.said / l.full) * 255], (id * (SHEET_ROWS + 1) + k) * 4));
      const used = lines.findLastIndex((l) => l.full);
      const own = place(files.length, file);
      // As long as its text; the slabs of a drum are all as long, or it would be full of holes.
      sheets.push({ node, file, ...own, long: own.beside & 4 ? 1 : Math.min(1, (Math.max(3, used) * CH + 1.3) / SHEET_H) });
    }
    range.push([from, n - from]);
  }
  await pause();
  const boxes = firstSheet.map((first, node) => boxOf(sheets.slice(first, first + graph.nodes[node].files.length)));
  return { sheets, firstSheet, chars: bytes.buffer.slice(0, n * RECORD), range, rows, boxes };
}

/** The strings the links are made of: the import path, over and over, from importer to imported. */
export function buildLinks(graph: GraphData, spacing: number): { data: Uint16Array; count: number } {
  const out: number[] = [];
  graph.links.forEach(([from, to], link) => {
    const a = graph.nodes[from];
    const b = graph.nodes[to];
    const len = Math.max(6, Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1], a.at[2] - b.at[2]) - (a.r + b.r) * 0.6);
    const text = `import "${b.path}"   `;
    // A whole number of repeats, so that the text has no seam as it runs.
    const n = Math.max(1, Math.round((len * 1.08) / spacing / text.length)) * text.length;
    for (let k = 0; k < n; k++) out.push(link, k, glyph(text[k % text.length]), n);
  });
  return { data: new Uint16Array(out), count: out.length / 4 };
}
