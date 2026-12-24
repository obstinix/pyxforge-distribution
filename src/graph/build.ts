// Turns the graph data into what the graphics card draws: where each sheet hangs in its package, and
// one 8-byte record per character.
import { glyph } from '../gl/atlas';
import type { GraphData, SheetData } from './types';

export const CH = 0.27; // height of a line of text on a sheet
export const CW = CH * 0.465;
const SHEET_COLS = 52;
export const SHEET_ROWS = 20;
export const SHEET_W = SHEET_COLS * CW + 0.6;
export const SHEET_H = SHEET_ROWS * CH + 1.05;

const TITLE_ROW = 255;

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
  /** How much of a full sheet its text needs. */
  long: number;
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
function place(files: number, file: number): Omit<SheetPlace, 'node' | 'file' | 'long'> {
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

/** Bytes of a character: its sheet (2), column, row, character, kind, and two spare. */
export const RECORD = 8;

export const pause = () => new Promise<void>((r) => setTimeout(r));

/** Builds the records package by package, giving way to the page every few milliseconds. */
export async function build(graph: GraphData, data: SheetData): Promise<Built> {
  const sheets: SheetPlace[] = [];
  const firstSheet: number[] = [];
  const range: Built['range'] = [];
  const rand = random(3);
  // Records grow in one buffer, written once and then swapped about.
  let room = 160000;
  let bytes = new Uint8Array(room * RECORD);
  let n = 0;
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
      let rows = 0;
      for (let i = 0, col = 0, row = 0; i < s.t.length; i++) {
        const ch = s.t[i];
        if (ch === '\n') {
          col = 0;
          row++;
          continue;
        }
        if (ch !== ' ' && col < SHEET_COLS && row < SHEET_ROWS) {
          rows = row + 1;
          put(id, col, row, glyph(ch), s.c.charCodeAt(i) - 48);
        }
        col++;
      }
      sheets.push({ node, file, ...place(files.length, file), long: Math.min(1, (Math.max(3, rows) * CH + 1.3) / SHEET_H) });
      const title = files[file][0].slice(0, 40);
      for (let i = 0; i < title.length; i++) put(id, i, TITLE_ROW, glyph(title[i]), 5);
    }
    // The package's records in random order, so that any first part of them is an even sample.
    const words = new Uint32Array(bytes.buffer, from * RECORD, (n - from) * 2);
    for (let i = n - from - 1; i > 0; i--) {
      if (!(i & 4095) && performance.now() - began > 7) {
        await pause();
        began = performance.now();
      }
      const j = Math.floor(rand() * (i + 1));
      for (let k = 0; k < 2; k++) {
        const t = words[i * 2 + k];
        words[i * 2 + k] = words[j * 2 + k];
        words[j * 2 + k] = t;
      }
    }
    range.push([from, n - from]);
  }
  await pause();
  return { sheets, firstSheet, chars: bytes.buffer.slice(0, n * RECORD), range, charCount: n };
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
