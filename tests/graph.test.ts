import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import graphJson from '../src/data/graph.json';
import sheetsJson from '../src/data/sheets.json';
import { axes } from '../src/block/fall';
import { build, SHEET_ROWS, type Built } from '../src/graph/build';
import { LOOK } from '../src/graph/looks';
import { FLOOR, Sim } from '../src/graph/sim';
import { GROUPS, type GraphData, type SheetData } from '../src/graph/types';

const graph = graphJson as unknown as GraphData;
let built: Built;
beforeAll(async () => {
  built = await build(graph, sheetsJson as unknown as SheetData);
});
const upright = (): [number, number, number, number] => [0, 0, 0, 1];

describe('the graph as blocks', () => {
  it('has a slab for each file and says where each line of its print begins and ends', () => {
    expect(built.sheets).toHaveLength(graph.totals.files);
    const { sheets } = sheetsJson as unknown as SheetData;
    const at = built.firstSheet[graph.nodes.findIndex((n) => n.path === 'internal/qemu')];
    const text = sheets[built.sheets[at].node][0].t.split('\n');
    for (let row = 0; row < SHEET_ROWS; row++) {
      const line = (text[row] ?? '').slice(0, 52).trimEnd();
      const [from, to] = built.rows.subarray((at * (SHEET_ROWS + 1) + row + 1) * 4);
      expect([from, to]).toEqual(line ? [line.length - line.trimStart().length, line.length] : [0, 0]);
    }
  });
  it('has the colours that the list beside it has', () => {
    const css = readFileSync('src/styles/explore.css', 'utf8');
    const listed = GROUPS.map((g) => new RegExp(`\\[data-group='${g}'\\] \\{ --c: (#\\w{6})`).exec(css)?.[1]);
    expect(listed).toEqual(LOOK.groups.map((c) => `#${c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`));
  });
  it('puts a box around each package that is about as large as its place in the layout', () => {
    built.boxes.forEach((b, i) => {
      expect(b.half.every((v) => v > 0.8), graph.nodes[i].path).toBe(true);
      // About as large as the radius the layout gave it.
      expect(Math.hypot(...b.half)).toBeLessThan(graph.nodes[i].r * 1.6 + 2);
    });
  });
  it('falls on the floor, comes to rest there, and goes home again', () => {
    const sim = new Sim(graph, built.boxes);
    for (let t = 0; t < 0.5; t += 1 / 60) sim.step(1 / 60, upright);
    sim.setGravity(true);
    let s = 0;
    for (; s < 20 && sim.moving; s += 1 / 60) sim.step(1 / 60, upright);
    expect(s).toBeLessThan(14);
    built.boxes.forEach((b, i) => {
      const X = axes(sim.rot[i]);
      const middle = sim.pos[i][1] + X[0][1] * b.at[0] + X[1][1] * b.at[1] + X[2][1] * b.at[2];
      const low = middle - b.half.reduce((sum, h, k) => sum + h * Math.abs(X[k][1]), 0);
      expect(low, graph.nodes[i].path).toBeGreaterThan(FLOOR - 0.6);
    });
    sim.setGravity(false);
    for (let t = 0; t < 9; t += 1 / 60) sim.step(1 / 60, upright);
    expect(sim.moving).toBe(false);
    graph.nodes.forEach((n, i) => expect(Math.hypot(...n.at.map((v, k) => v - sim.pos[i][k]))).toBeLessThan(0.1));
  }, 30_000);
});
