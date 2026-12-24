// The picture that closes every page, as far as it can be tested without a graphics card: its solid.
import { describe, expect, it } from 'vitest';
import { compass, LETTER, LINES, SOLID, STRIDE, WAVES } from '../src/engraving/scene';

const { points, faces } = compass();
const count = points.length / STRIDE;
const at = (i: number, k: number, n = 1) => Array.from(points.subarray(i * STRIDE + k, i * STRIDE + k + n));

describe('the engraved compass', () => {
  it('is made of whole triangles between points that exist', () => {
    expect(faces.length % 3).toBe(0);
    expect(faces.reduce((a, b) => Math.max(a, b), 0)).toBe(count - 1);
    expect(points.every(Number.isFinite)).toBe(true);
    // It is small enough to be made while somebody scrolls.
    expect(count).toBeLessThan(60000);
  });
  it('knows which way every surface faces', () => {
    for (let i = 0; i < count; i++) expect(Math.hypot(...at(i, 3, 3)), String(i)).toBeCloseTo(1, 2);
    // Turned bodies face away from their inside: the way a triangle runs round says the same as its points.
    let right = 0;
    for (let f = 0; f < faces.length; f += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => at(faces[f + k], 0, 3));
      const [u, v] = [b, c].map((p) => p.map((x, k) => x - a[k]));
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const said = [0, 1, 2].map((k) => at(faces[f + k], 3, 3)).reduce((s, m) => s.map((x, k) => x + m[k]));
      if (n[0] * said[0] + n[1] * said[1] + n[2] * said[2] >= -1e-9) right++;
    }
    expect(right / (faces.length / 3)).toBeGreaterThan(0.999);
  });
  it('is as large as the compass of the background, and stands half in the water', () => {
    const heights = Array.from({ length: count }, (_, i) => at(i, 2)[0]);
    const wide = Array.from({ length: count }, (_, i) => Math.abs(at(i, 0)[0]));
    expect(Math.max(...heights)).toBeGreaterThan(1.8);
    expect(Math.min(...heights)).toBeLessThan(-1);
    expect(Math.max(...wide)).toBeGreaterThan(1.6);
    expect(Math.max(...wide)).toBeLessThan(1.9);
  });
  it('has lines, solid marks and four letters', () => {
    const kinds = [LINES, SOLID, LETTER].map((k) => Array.from({ length: count }, (_, i) => at(i, 9)[0]).filter((x) => x === k).length);
    expect(kinds[0]).toBeGreaterThan(kinds[1]);
    expect(kinds[1]).toBeGreaterThan(72 * 4 - 1);
    expect(kinds[2]).toBe(16);
  });
  it('lies in a sea of the same waves', () => {
    expect(WAVES).toHaveLength(34);
    for (const [long, high] of WAVES) expect(high / long).toBeLessThan(0.08);
  });
});
