import { describe, expect, it } from 'vitest';
import { step, touch, wake, type Box, type World } from '../src/physics/bodies';

const box = (o: Partial<Box>): Box => ({ x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, w: 100, h: 40, ...o });
const room = (...boxes: Box[]): World => ({ boxes, gravity: [0, 2400], left: 0, right: 1000, floor: 600 });
const run = (w: World, s: number) => {
  for (let t = 0; t < s; t += 1 / 60) step(w, 1 / 60);
};

describe('panels as bodies', () => {
  it('falls, lands on the floor and sleeps', () => {
    const b = box({ x: 500, y: 100, a: 0.4 });
    const w = room(b);
    run(w, 6);
    expect(b.asleep).toBe(true);
    const flat = Math.abs(Math.sin(b.a)) < 0.03;
    const upright = Math.abs(Math.cos(b.a)) < 0.03;
    expect(flat || upright).toBe(true);
    expect(b.y + (flat ? 20 : 50)).toBeCloseTo(600, -0.5);
  });

  it('stacks without sinking in', () => {
    const boxes = [0, 1, 2, 3].map((i) => box({ x: 500 + i * 3, y: 550 - i * 60 }));
    const w = room(...boxes);
    run(w, 5);
    boxes.forEach((b, i) => expect(Math.abs(b.y - (580 - i * 40))).toBeLessThan(4));
    expect(boxes.every((b) => b.asleep)).toBe(true);
  });

  it('stays inside the walls when thrown', () => {
    const b = box({ x: 500, y: 300, vx: 6000, vy: -900, va: 4 });
    const w = room(b);
    run(w, 5);
    expect(b.x).toBeGreaterThan(0);
    expect(b.x).toBeLessThan(1000);
    expect(b.y).toBeLessThan(600);
  });

  it('wakes a sleeper that is pushed by a held one', () => {
    const a = box({ x: 500, y: 580 });
    const w = room(a);
    run(w, 2);
    expect(a.asleep).toBe(true);
    const hand = box({ x: 420, y: 580, held: true, vx: 300 });
    w.boxes.push(hand);
    for (let i = 0; i < 20; i++) {
      hand.x += 5;
      step(w, 1 / 60);
    }
    expect(a.x).toBeGreaterThan(540);
    wake(w);
    expect(a.asleep).toBe(false);
  });

  it('stays finite when time stands still and when bodies change size', () => {
    const boxes = Array.from({ length: 6 }, (_, i) => box({ x: 300 + i * 70, y: 200 + (i % 3) * 90, w: 320, h: 260, va: i - 3, vx: i * 90 }));
    const w = room(...boxes);
    for (let i = 0; i < 300; i++) {
      for (const b of boxes) (b.w += (120 - b.w) * 0.1), (b.h += (40 - b.h) * 0.1);
      if (i % 50 === 0) wake(w);
      step(w, i % 7 ? 1 / 60 : 0);
    }
    for (const b of boxes) expect([b.x, b.y, b.a, b.vx, b.vy, b.va].every(Number.isFinite)).toBe(true);
  });

  it('finds a contact between overlapping boxes, pointing from the first to the second', () => {
    const m = touch(box({ x: 100, y: 100 }), box({ x: 100, y: 135 }));
    expect(m?.n[1]).toBeCloseTo(1);
    expect(m?.points).toHaveLength(2);
    expect(touch(box({ x: 0 }), box({ x: 200 }))).toBeNull();
  });
});
