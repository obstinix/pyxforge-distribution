import { describe, expect, it } from 'vitest';
import { around, fracture, grow, type Pt } from '../src/theme/fracture';

const area = (p: readonly Pt[]) => Math.abs(p.reduce((a, [x, y], i) => a + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0) / 2);

describe('fracture', () => {
  for (const [w, h, at] of [[1280, 800, [700, 400]], [360, 760, [40, 700]], [1920, 1080, [1900, 20]]] as const) {
    const f = fracture(w, h, at, 80, 7);
    it(`covers a ${w}×${h} page with shards, without gaps or overlaps`, () => {
      expect(f.shards.length).toBeGreaterThan(20);
      const sum = f.shards.reduce((a, s) => a + area(s.outline), 0);
      expect(Math.abs(sum - w * h) / (w * h)).toBeLessThan(0.002);
    });
    it(`grows cracks in it that stay connected to the blow`, () => {
      const g = grow(f, at, 300, 3);
      expect(g.length + around(f, at).length).toBeGreaterThan(3);
      const reached = new Set(around(f, at));
      for (const c of g) {
        expect(reached.has(c.from)).toBe(true);
        const e = f.edges[c.edge];
        expect(e.border).toBe(false);
        reached.add(e.a === c.from ? e.b : e.a);
      }
    });
  }
  it('is the same for the same seed', () => {
    expect(fracture(800, 600, [400, 300], 60, 5)).toEqual(fracture(800, 600, [400, 300], 60, 5));
  });
  it('reaches everywhere with a full-strength blow, so every shard comes loose', () => {
    for (const [w, h, at] of [[1280, 800, [640, 400]], [390, 844, [370, 820]], [1920, 1080, [12, 540]]] as const)
      for (let seed = 1; seed < 30; seed++) {
        const f = fracture(w, h, at, 90, seed);
        const touched = new Set([...around(f, at), ...grow(f, at, 1e5, 1, 1).flatMap((c) => [f.edges[c.edge].a, f.edges[c.edge].b])]);
        const inner = f.edges.filter((e) => !e.border).flatMap((e) => [e.a, e.b]);
        expect(inner.filter((n) => !touched.has(n)), `${w}×${h}, seed ${seed}`).toEqual([]);
      }
  });
});
