import { describe, expect, it } from 'vitest';
import block from '../src/data/block.json';
import graph from '../src/data/graph.json';
import sheets from '../src/data/sheets.json';
import { axes, body, Fall, loosen, type Body, type Q, type Room, type V3 } from '../src/block/fall';
import { BRICK, CELLS, COLS, LINES, place } from '../src/block/shape';

const HALF = BRICK.map((v) => v / 2) as V3;
const ROOM: Room = { floor: -5, x: [-9, 9], z: [-3.2, 2.4] };
const run = (f: Fall, s: number) => {
  for (let t = 0; t < s; t += 1 / 60) f.step(1 / 60);
};
/** How far the lowest corner of a brick is under the floor, or outside the walls. */
const outside = (b: Body, r: Room) => {
  const X = axes(b.q);
  let worst = 0;
  for (const s of [-1, 1]) for (const t of [-1, 1]) for (const u of [-1, 1]) {
    const c = [0, 1, 2].map((k) => b.p[k] + X[0][k] * HALF[0] * s + X[1][k] * HALF[1] * t + X[2][k] * HALF[2] * u);
    worst = Math.max(worst, r.floor - c[1], r.x[0] - c[0], c[0] - r.x[1], r.z[0] - c[2], c[2] - r.z[1]);
  }
  return worst;
};

describe('the logo as a solid', () => {
  it('has thirty bricks, and is a P from the front and an F from the right', () => {
    expect(CELLS).toHaveLength(30);
    const seen = (from: (c: (typeof CELLS)[number]) => number) => Array.from({ length: 6 }, (_, y) => Array.from({ length: 4 }, (_, k) => (CELLS.some((c) => c[1] === y && from(c) === k) ? '#' : '.')).join(''));
    expect(seen((c) => c[0])).toEqual(['####', '#..#', '#..#', '####', '#...', '#...']);
    expect(seen((c) => c[2])).toEqual(['####', '#...', '###.', '#...', '#...', '#...']);
  });
  it('is printed with lines that are in the source, each brick with a file of another package', () => {
    expect(block.commit).toBe(sheets.commit);
    expect(block.bricks).toHaveLength(30);
    expect(new Set(block.bricks.map((b) => b.package)).size).toBe(30);
    for (const b of block.bricks) {
      const i = graph.nodes.findIndex((n) => n.path === b.package);
      expect(graph.nodes[i].files.at(-1)![0]).toBe(b.file);
      const source = sheets.sheets[i].map((s) => s.t).join('\n').replace(/\s+/g, '');
      const lines = b.lines.split('\n');
      expect(lines).toHaveLength(LINES);
      for (const l of lines) {
        expect(l.length).toBeLessThanOrEqual(COLS);
        expect(source, `${b.package}: ${l}`).toContain(l.replace(/\s+/g, ''));
      }
    }
  });
});

describe('bricks that fall', () => {
  it('land flat, rest on the floor and sleep', () => {
    const b = body([0, 2, 0], [0.2, 0.1, 0.3, 0.93]);
    const f = new Fall([b], ROOM, HALF);
    run(f, 5);
    expect(b.asleep).toBe(true);
    expect(Math.max(...axes(b.q).map((x) => Math.abs(x[1])))).toBeGreaterThan(0.999);
    expect(outside(b, ROOM)).toBeLessThan(0.03);
  });
  it('stack three high and stay there', () => {
    const all = [0, 1, 2].map((i) => body([0.05 * i, ROOM.floor + 0.55 + i * 1.05, 0]));
    const f = new Fall(all, ROOM, HALF);
    run(f, 4);
    all.forEach((b, i) => expect(Math.abs(b.p[1] - (ROOM.floor + 0.5 + i))).toBeLessThan(0.05));
    expect(f.moving).toBe(false);
  });
  it('come down as a heap from the solid: inside the room, not inside each other, and at rest', () => {
    const all = CELLS.map((c, i) => body(place(c), [0, 0, 0, 1], [Math.sin(i) * 1.5, 0, Math.cos(i * 2) * 1.5], [Math.sin(i * 3), Math.cos(i), Math.sin(i * 5)]));
    const f = new Fall(all, ROOM, HALF);
    run(f, 9);
    for (const b of all) {
      expect([...b.p, ...b.q].every(Number.isFinite)).toBe(true);
      expect(outside(b, ROOM)).toBeLessThan(0.06);
    }
    expect(all.filter((b) => b.asleep).length).toBeGreaterThan(27);
    for (let i = 0; i < 30; i++) for (let j = i + 1; j < 30; j++) expect(Math.hypot(...all[i].p.map((v, k) => v - all[j].p[k]))).toBeGreaterThan(0.9);
  });
  it('make a low heap wherever the solid lets go of them, on a phone too, where they hardly fall', () => {
    // The rooms of a window of 390 by 844 and of 1440 by 900, and the height above the floor of the line of text.
    const rooms: [Room, number][] = [[{ floor: -4.06, x: [-5.8, 5.8], z: [-4.2, 1.5] }, 7.1], [{ floor: -5.38, x: [-4.4, 4.8], z: [-3.4, 2.3] }, 6.8]];
    for (const [room, line] of rooms) for (const [yaw, spin] of [[-Math.PI / 4, 0], [-0.62, 0.1], [0, 0], [1.9, 4]]) {
      const q: Q = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
      const X = axes(q);
      const pose = CELLS.map(place).map((h) => ({ q, p: [0, 1, 2].map((a) => X[0][a] * h[0] + X[1][a] * h[1] + X[2][a] * h[2]) as V3 }));
      const f = new Fall(loosen(pose, [spin, 0], room.floor), room, HALF);
      run(f, 6);
      const top = Math.max(...f.bodies.map((b) => axes(b.q).reduce((h, a, k) => h + HALF[k] * Math.abs(a[1]), b.p[1] - room.floor)));
      expect(top).toBeLessThan(line - 0.4);
      expect(f.bodies.filter((b) => b.asleep).length).toBeGreaterThan(27);
      for (const b of f.bodies) expect(outside(b, room)).toBeLessThan(0.06);
    }
  }, 30_000);
  it('stay in the room when they are thrown hard', () => {
    const b = body([0, 0, 0], [0, 0, 0, 1], [70, 20, -40], [9, -7, 5]);
    const f = new Fall([b], ROOM, HALF);
    run(f, 6);
    expect(outside(b, ROOM)).toBeLessThan(0.06);
  });
  it('follow a hand, and wake what they push', () => {
    const [a, b] = [body([-4, ROOM.floor + 0.5, 0]), body([0, ROOM.floor + 0.5, 0])];
    const f = new Fall([a, b], ROOM, HALF);
    run(f, 1.5);
    expect(b.asleep).toBe(true);
    a.hand = [1, ROOM.floor + 0.6, 0];
    run(f, 1);
    expect(b.p[0]).toBeGreaterThan(1);
    a.hand = null;
    run(f, 3);
    expect(f.moving).toBe(false);
  });
});
