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
const HEX = [...'0123456789abcdef'].map(glyph);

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

const pause = () => new Promise<void>((r) => setTimeout(r));

/** Builds the records package by package, giving way to the page every few milliseconds. */
export async function build(graph: GraphData, data: SheetData): Promise<Built> {
  const sheets: SheetPlace[] = [];
  const firstSheet: number[] = [];
  const range: Built['range'] = [];
  const rand = random(3);
  // Records grow in one buffer: 12 bytes each, written once and then swapped about.
  let room = 160000;
  let bytes = new Uint8Array(room * 12);
  let n = 0;
  let began = performance.now();
  const put = (sheet: number, x1: number, y1: number, x2: number, y2: number, g1: number, k1: number, g2: number, k2: number) => {
    if (n === room) {
      const more = new Uint8Array((room *= 2) * 12);
      more.set(bytes);
      bytes = more;
    }
    const o = n++ * 12;
    bytes[o] = sheet & 255;
    bytes[o + 1] = sheet >> 8;
    bytes[o + 2] = rand() * 255;
    bytes[o + 4] = x1;
    bytes[o + 5] = y1;
    bytes[o + 6] = x2;
    bytes[o + 7] = y2;
    bytes[o + 8] = g1;
    bytes[o + 9] = k1;
    bytes[o + 10] = g2;
    bytes[o + 11] = k2;
  };
  // Four numbers a character: column, row, character, kind.
  const source = new Uint8Array(SHEET_COLS * SHEET_ROWS * 4);
  const machine = new Uint8Array(192 * 2 * 4);
  const shuffle = (a: Uint8Array, count: number) => {
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      for (let k = 0; k < 4; k++) {
        const t = a[i * 4 + k];
        a[i * 4 + k] = a[j * 4 + k];
        a[j * 4 + k] = t;
      }
    }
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
      sheets.push({ node, file, ...place(files.length, file) });
      const s = data.sheets[node][file];
      let ns = 0;
      for (let i = 0, col = 0, row = 0; i < s.t.length; i++) {
        const ch = s.t[i];
        if (ch === '\n') {
          col = 0;
          row++;
          continue;
        }
        if (ch !== ' ' && col < SHEET_COLS && row < SHEET_ROWS) {
          const o = ns++ * 4;
          source[o] = col;
          source[o + 1] = row;
          source[o + 2] = glyph(ch);
          source[o + 3] = s.c.charCodeAt(i) - 48;
        }
        col++;
      }
      const code = atob(s.b);
      let nm = 0;
      for (let i = 0; i < code.length; i++) {
        const v = code.charCodeAt(i);
        const col = (i % 16) * 3 + (i % 16 > 7 ? 1 : 0) + 1;
        // Zeros and padding step back; calls, jumps and returns stand out.
        const kind = v === 0 || v === 0xcc ? 1 : v === 0xe8 || v === 0xe9 || v === 0xc3 ? 4 : 0;
        for (let k = 0; k < 2; k++) {
          const o = nm++ * 4;
          machine[o] = col + k;
          machine[o + 1] = i >> 4;
          machine[o + 2] = HEX[k ? v & 15 : v >> 4];
          machine[o + 3] = kind;
        }
      }
      const title = files[file][0].slice(0, 40);
      for (let i = 0; i < title.length; i++) put(id, i, TITLE_ROW, i, TITLE_ROW, glyph(title[i]), 5, glyph(title[i]), 5);
      // Pair characters at random places, so the change from text to bytes has no direction.
      shuffle(source, ns);
      shuffle(machine, nm);
      for (let i = 0; i < Math.max(ns, nm); i++) {
        const a = i * 4;
        const here = i < ns;
        const there = i < nm;
        put(id, here ? source[a] : machine[a], here ? source[a + 1] : machine[a + 1], there ? machine[a] : source[a], there ? machine[a + 1] : Math.min(source[a + 1], 11), here ? source[a + 2] : NONE, here ? source[a + 3] : 0, there ? machine[a + 2] : NONE, there ? machine[a + 3] : 0);
      }
    }
    // The package's records in random order, so that any first part of them is an even sample.
    const words = new Uint32Array(bytes.buffer, from * 12, (n - from) * 3);
    for (let i = n - from - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      for (let k = 0; k < 3; k++) {
        const t = words[i * 3 + k];
        words[i * 3 + k] = words[j * 3 + k];
        words[j * 3 + k] = t;
      }
    }
    range.push([from, n - from]);
  }
  return { sheets, firstSheet, chars: bytes.buffer.slice(0, n * 12), range, charCount: n };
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
