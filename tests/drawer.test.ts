import { describe, expect, it } from 'vitest';
import { HOLLOW, outline } from '../src/ui/outline';
import { Spring } from '../src/ui/spring';

const [CX, TW, TH] = [720, 140, 46];
/** The points the line goes through. */
const points = (d: string) =>
  [...d.matchAll(/([MLA])([^MLAZ]*)/g)].map(([, , p]) => p.trim().split(/\s+/).map(Number).slice(-2) as [number, number]);
/** The drawer at a part of its way, as it is drawn: the width is ahead of the height. */
const at = (t: number, w = 1184, h = 420) => outline(CX, TW + 2 * HOLLOW + (w - TW - 2 * HOLLOW) * Math.min(1, t * 1.15), h * t, TW, TH);

describe('the outline of the drawer', () => {
  it('is one closed line, the same on both sides, at every moment', () => {
    for (let t = 0; t <= 1; t += 0.02) {
      const d = at(t);
      expect(d.match(/M/g)).toHaveLength(1);
      expect(d.endsWith('Z')).toBe(true);
      expect(d).not.toContain('NaN');
      const all = points(d);
      const back = [...all].reverse();
      all.forEach(([x, y], i) => {
        expect(x + back[i][0]).toBeCloseTo(2 * CX, 1);
        expect(y).toBeCloseTo(back[i][1], 1);
      });
    }
  });
  it('is only the tab when it is shut, and the sheet with the tab under it when it is open', () => {
    const shut = points(at(0));
    expect(Math.max(...shut.map(([, y]) => y))).toBeCloseTo(TH, 1);
    expect(Math.max(...shut.map(([x]) => x)) - CX).toBeCloseTo(TW / 2 + HOLLOW, 1);
    const open = points(at(1));
    expect(Math.max(...open.map(([, y]) => y))).toBeCloseTo(420 + TH, 1);
    expect(open.some(([x]) => Math.abs(x - (CX + 592)) < 0.1)).toBe(true);
  });
  it('grows from one into the other without a jump', () => {
    let before = points(at(0));
    for (let t = 0.002; t <= 1; t += 0.002) {
      const now = points(at(t));
      expect(now).toHaveLength(before.length);
      now.forEach(([x, y], i) => expect(Math.hypot(x - before[i][0], y - before[i][1])).toBeLessThan(4));
      before = now;
    }
  });
});

describe('the spring that moves it', () => {
  const drawer = () => new Spring(0, 14, 0.82, 0.4);
  it('is as good as open after about 450 ms, and comes to rest at its goal', () => {
    const s = drawer();
    s.goal = 420;
    let there = 0;
    let t = 0;
    while (s.step(1 / 120) && t < 3) {
      t += 1 / 120;
      if (Math.abs(s.goal - s.x) > 420 * 0.02) there = t;
    }
    expect(there).toBeGreaterThan(0.2);
    expect(there).toBeLessThan(0.5);
    expect(t).toBeLessThan(1);
    expect([s.x, s.v]).toEqual([420, 0]);
  });
  it('can be caught half way: it goes on from where it is and as fast as it is', () => {
    const s = drawer();
    s.goal = 420;
    for (let i = 0; i < 10; i++) s.step(1 / 60);
    const [x, v] = [s.x, s.v];
    expect(x).toBeGreaterThan(60);
    expect(v).toBeGreaterThan(200);
    s.goal = 0;
    s.step(1 / 240);
    // It still goes the old way for a moment, then turns.
    expect(s.x).toBeGreaterThan(x);
    expect(s.x - x).toBeLessThan(v / 200);
    for (let i = 0; i < 200; i++) s.step(1 / 60);
    expect(s.x).toBe(0);
  });
  it('is the same at thirty and at two hundred and forty pictures a second', () => {
    const after = (rate: number) => {
      const s = drawer();
      s.goal = 420;
      for (let i = 0; i < 0.2 * rate; i++) s.step(1 / rate);
      return s.x;
    };
    expect(Math.abs(after(30) - after(240))).toBeLessThan(4);
  });
});
