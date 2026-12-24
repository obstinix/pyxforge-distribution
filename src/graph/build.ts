// Turns the graph data into what the graphics card draws: where each sheet hangs in its package, and
// one 12-byte record per character. A record holds the character twice, as source and as machine
// code, so the whole graph can change from one to the other.
import { glyph } from '../gl/atlas';
import type { GraphData, SheetData } from './types';

export const CH = 0.27; // height of a line of text on a sheet
export const CW = CH * 0.465;
export const SHEET_COLS = 52;
export const SHEET_ROWS = 20;
export const SHEET_W = SHEET_COLS * CW + 0.6;
export const SHEET_H = SHEET_ROWS * CH + 1.05;

const TITLE_ROW = 255;
const NONE = 0;

function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SheetPlace {
  node: number;
  file: number;
  x: number;
  y: number;
  z: number;
  scale: number;
  yaw: number;
}

export interface Built {
  sheets: SheetPlace[];
  /** First sheet of each package. */
  firstSheet: number[];
  chars: ArrayBuffer;
  /** Range of character records per package, in random order: any first part of it is an even sample. */
  range: [from: number, count: number][];
  charCount: number;
}

/** A few files are a stack with the largest in front; many are a drum around the centre. */
function place(files: number, file: number): Omit<SheetPlace, 'node' | 'file'> {
  if (files <= 8) {
    const k = file - (files - 1) / 2;
    return { x: -k * 0.62, y: -k * 0.62, z: k * 1.25, scale: 1, yaw: 0 };
  }
  const rows = Math.max(2, Math.round(Math.sqrt(files / 2.3)));
  const cols = Math.ceil(files / rows);
  const scale = files > 60 ? 0.62 : 0.58;
  const radius = (cols * 7.6 * scale) / (2 * Math.PI);
  const col = Math.floor(file / rows);
  const row = file % rows;
  // Each column is turned and raised a little against the next: a drum, not a grid.
  const a = ((col + (row % 2) * 0.08) / cols) * Math.PI * 2;
  return { x: Math.sin(a) * radius, z: Math.cos(a) * radius, y: ((rows - 1) / 2 - row) * 7 * scale + Math.sin(a * 3) * 0.35, scale, yaw: a };
}

export function build(graph: GraphData, data: SheetData): Built {
  const sheets: SheetPlace[] = [];
  const firstSheet: number[] = [];
  const range: Built['range'] = [];
  const records: number[][] = [];
  const rand = random(3);
  graph.nodes.forEach((n, node) => {
    firstSheet.push(sheets.length);
    const mine: number[][] = [];
    n.files.forEach(([name], file) => {
      const id = sheets.length;
      sheets.push({ node, file, ...place(n.files.length, file) });
      const s = data.sheets[node][file];
      const source: [number, number, number, number][] = [];
      s.t.split('\n').forEach((line, row) => {
        const kinds = s.c.split('\n')[row] ?? '';
        [...line].forEach((ch, col) => ch !== ' ' && source.push([col, row, glyph(ch), +(kinds[col] ?? 0)]));
      });
      const bytes = Uint8Array.from(atob(s.b), (c) => c.charCodeAt(0));
      const machine: [number, number, number, number][] = [];
      bytes.forEach((b, i) => {
        const col = (i % 16) * 3 + (i % 16 > 7 ? 1 : 0) + 1;
        const row = Math.floor(i / 16);
        // Zeros and padding step back; everything else is code.
        const kind = b === 0 || b === 0xcc ? 1 : b === 0xe8 || b === 0xe9 || b === 0xc3 ? 4 : 0;
        const h = b.toString(16).padStart(2, '0');
        machine.push([col, row, glyph(h[0]), kind], [col + 1, row, glyph(h[1]), kind]);
      });
      const title = name.slice(0, 40);
      for (let i = 0; i < title.length; i++) mine.push([id, rand() * 255, i, TITLE_ROW, i, TITLE_ROW, glyph(title[i]), 5, glyph(title[i]), 5]);
      // Pair characters at random places, so the change from text to bytes has no direction.
      for (const list of [source, machine]) for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      for (let i = 0; i < Math.max(source.length, machine.length); i++) {
        const a = source[i] ?? [machine[i][0], machine[i][1], NONE, 0];
        const b = machine[i] ?? [source[i][0], Math.min(source[i][1], 11), NONE, 0];
        mine.push([id, rand() * 255, a[0], a[1], b[0], b[1], a[2], a[3], b[2], b[3]]);
      }
    });
    for (let i = mine.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [mine[i], mine[j]] = [mine[j], mine[i]];
    }
    range.push([records.length, mine.length]);
    for (const r of mine) records.push(r);
  });
  const chars = new ArrayBuffer(records.length * 12);
  const u16 = new Uint16Array(chars);
  const u8 = new Uint8Array(chars);
  records.forEach((r, i) => {
    u16[i * 6] = r[0];
    u8[i * 12 + 2] = r[1];
    for (let k = 0; k < 8; k++) u8[i * 12 + 4 + k] = r[k + 2];
  });
  return { sheets, firstSheet, chars, range, charCount: records.length };
}

/** The strings the links are made of: the import path, over and over, from importer to imported. */
export function buildLinks(graph: GraphData, spacing: number): { data: Uint16Array; count: number; perLink: number[] } {
  const out: number[] = [];
  const perLink: number[] = [];
  graph.links.forEach(([from, to], link) => {
    const a = graph.nodes[from];
    const b = graph.nodes[to];
    const len = Math.max(6, Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1], a.at[2] - b.at[2]) - (a.r + b.r) * 0.6);
    const n = Math.ceil((len * 1.08) / spacing);
    const text = `import "${b.path}"   `;
    perLink.push(n);
    for (let k = 0; k < n; k++) out.push(link, k, glyph(text[k % text.length]), n);
  });
  return { data: new Uint16Array(out), count: out.length / 4, perLink };
}
