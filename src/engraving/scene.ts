// The compass of the background once more, as a solid: the same numbers as in scripts/art/compass.py. Every
// surface has lines laid on it as an engraver would lay them: round the rims, across the rings, along the
// points of the rose. A line stands wherever the line coordinate of a surface is a whole number.
// x goes to the right, y into the picture, z up. North is +y of the card, and +z is up out of the card.
type V = [number, number, number];
/** A turn and a place: three rows of four. */
type Place = number[];

/** Lines on a surface for each unit of length. The shader leaves some out, or adds some, as the eye needs. */
const DENSE = 38;
/** Numbers for each point: where it is, which way it faces, its line coordinate, how light the material is, how it shines, and what it is. */
export const STRIDE = 10;
/** What a point belongs to: lines, one solid tone, or a letter of the card. */
export const [LINES, SOLID, LETTER] = [0, 1, 2];

const rad = (d: number) => (d * Math.PI) / 180;
const euler = (x: number, y: number, z: number, move: V = [0, 0, 0]): Place => {
  const [cx, sx, cy, sy, cz, sz] = [x, y, z].flatMap((d) => [Math.cos(rad(d)), Math.sin(rad(d))]);
  return [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx, move[0], sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx, move[1], -sy, cy * sx, cy * cx, move[2]];
};
const times = (a: Place, b: Place): Place => [0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0)));
const unit = (v: V): V => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const minus = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

interface Look {
  /** How light the material is, from 0 to 1. */
  light: number;
  shine: number;
}
const BRASS: Look = { light: 0.86, shine: 1 };
const WORN: Look = { light: 0.5, shine: 0.55 };

class Solid {
  readonly points: number[] = [];
  readonly faces: number[] = [];
  point(m: Place, p: V, n: V, s: number, look: Look, what = LINES): number {
    const [x, y, z] = p;
    const [a, b, c] = n;
    this.points.push(m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11], m[0] * a + m[1] * b + m[2] * c, m[4] * a + m[5] * b + m[6] * c, m[8] * a + m[9] * b + m[10] * c, s, look.light, look.shine, what);
    return this.points.length / STRIDE - 1;
  }

  /**
   * A profile of (radius, height) turned round the axis, the outside on the right of its way.
   * @param o.lines round: the lines run round the axis; across: they run along the profile
   * @param o.edge profile pieces narrower than this are one solid line
   */
  lathe(m: Place, profile: [r: number, z: number][], look: Look, o: { lines: 'round' | 'across'; smooth?: boolean; closed?: boolean; from?: number; to?: number; edge?: number }): void {
    const { from = 0, to = 2 * Math.PI, edge = 0 } = o;
    const n = profile.length;
    const pieces = Array.from({ length: o.closed ? n : n - 1 }, (_, i) => {
      const [a, b] = [profile[i], profile[(i + 1) % n]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return { a, b, l, n: [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] as [number, number] };
    });
    const steps = Math.max(12, Math.round((Math.max(...profile.map((p) => p[0])) * Math.abs(to - from)) / 0.045));
    let way = 0;
    pieces.forEach((p, i) => {
      const near = (q?: { n: [number, number] }): [number, number] => {
        if (!o.smooth || !q) return p.n;
        const l = Math.hypot(p.n[0] + q.n[0], p.n[1] + q.n[1]) || 1;
        return [(p.n[0] + q.n[0]) / l, (p.n[1] + q.n[1]) / l];
      };
      const ends = [
        { at: p.a, n: near(pieces[i - 1]), s: way * DENSE },
        { at: p.b, n: near(pieces[i + 1]), s: (way + p.l) * DENSE },
      ];
      const lines = Math.round(((p.a[0] + p.b[0]) / 2) * (to - from) * DENSE);
      const what = p.l < edge ? SOLID : LINES;
      let last: number[] = [];
      for (let k = 0; k <= steps; k++) {
        const t = from + ((to - from) * k) / steps;
        const [c, s] = [Math.cos(t), Math.sin(t)];
        const row = ends.map((e) => this.point(m, [e.at[0] * c, e.at[0] * s, e.at[1]], [e.n[0] * c, e.n[0] * s, e.n[1]], o.lines === 'round' ? e.s : (lines * k) / steps, look, what));
        if (k) this.faces.push(last[0], row[0], row[1], last[0], row[1], last[1]);
        last = row;
      }
      way += p.l;
    });
  }
  /** A round rod from a to b, with lines round it. */
  rod(m: Place, a: V, b: V, r: number, look: Look): void {
    const along = minus(b, a);
    const l = Math.hypot(...along);
    const z = unit(along);
    const x = unit(cross(Math.abs(z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], z));
    const y = cross(z, x);
    this.lathe(times(m, [x[0], y[0], z[0], a[0], x[1], y[1], z[1], a[1], x[2], y[2], z[2], a[2]]), [[r, 0], [r, l]], look, { lines: 'round' });
  }
  ball(m: Place, at: V, r: number, look: Look): void {
    const N = Math.max(6, Math.round(r / 0.012));
    this.lathe(times(m, euler(24, 20, 0, at)), Array.from({ length: N + 1 }, (_, i) => [r * Math.sin((Math.PI * i) / N) + 1e-5, -r * Math.cos((Math.PI * i) / N)] as [number, number]), look, { lines: 'round', smooth: true });
  }
  /** A flat piece with straight lines on it. */
  flat(m: Place, corners: V[], look: Look, line: (p: V) => number, what = LINES): void {
    const n = unit(cross(minus(corners[1], corners[0]), minus(corners[2], corners[0])));
    const all = corners.map((p) => this.point(m, p, n[2] < 0 ? (n.map((x) => -x) as V) : n, line(p), look, what));
    for (let i = 2; i < all.length; i++) this.faces.push(...(n[2] < 0 ? [all[0], all[i], all[i - 1]] : [all[0], all[i - 1], all[i]]));
  }
}

/** A flat ring with softened edges, as a gimbal ring is: high along the axis, thin across it. */
const ring = (radius: number, thick: number, high: number): [number, number][] => {
  const e = Math.min(thick, high) * 0.28;
  const [r0, r1, z] = [radius - thick / 2, radius + thick / 2, high / 2];
  return [[r0 + e, -z], [r1 - e, -z], [r1, -z + e], [r1, z - e], [r1 - e, z], [r0 + e, z], [r0, z - e], [r0, -z + e]];
};

export interface Scene {
  points: Float32Array<ArrayBuffer>;
  faces: Uint32Array<ArrayBuffer>;
}

export function compass(): Scene {
  const solid = new Solid();
  // How it lies: nearly upright, its card to the eye, every ring at an angle of its own.
  const whole = euler(79, 0, -7, [0, 0, 0.5]);
  const outer = times(whole, euler(-15, 0, 0));
  const inner = times(outer, euler(0, 17, 0));
  const bowl = times(inner, euler(8, -6, -14));

  // The card, with a rose of thirty-two points, each folded along its middle: one side light, one dark.
  solid.lathe(bowl, [[0, -0.03], [1, -0.03], [1, 0], [1e-4, 0]], { light: 0.17, shine: 0 }, { lines: 'round' });
  const [pale, dark]: Look[] = [{ light: 0.95, shine: 0.1 }, { light: 0.05, shine: 0.05 }];
  for (const [turn, step, long, base, wide, lift] of [[22.5, 45, 0.52, 0.22, 0.13, 0.016], [45, 90, 0.62, 0.17, 0.23, 0.034], [0, 90, 0.7, 0.14, 0.27, 0.055]])
    for (let k = turn; k < 360 + turn; k += step) {
      const a = rad(90 - k);
      const [along, side]: V[] = [[Math.cos(a), Math.sin(a), 0], [Math.sin(a), -Math.cos(a), 0]];
      const at = (l: number, w: number, z: number): V => [along[0] * l + side[0] * w, along[1] * l + side[1] * w, z];
      const [tip, right, left, fold, middle] = [at(long, 0, 0.004), at(base, wide * 0.62, 0.004), at(base, -wide * 0.62, 0.004), at(base, 0, lift * 1.9), at(0, 0, lift * 1.9)];
      const line = (p: V) => (p[0] * side[0] + p[1] * side[1]) * DENSE + 0.5;
      solid.flat(bowl, [tip, fold, right], dark, line);
      solid.flat(bowl, [tip, left, fold], pale, line);
      solid.flat(bowl, [fold, middle, right], dark, line);
      solid.flat(bowl, [fold, left, middle], pale, line);
    }
  // The degrees, with longer marks at every fifteen, and the line under them.
  const mark: Look = { light: 0.95, shine: 0 };
  for (let i = 0; i < 72; i++) {
    const long = i % 3 ? 0.045 : 0.085;
    const wide = i % 3 ? 0.008 : 0.013;
    const [c, s] = [Math.cos(rad(i * 5)), Math.sin(rad(i * 5))];
    solid.flat(bowl, [[0.985 - long, -wide], [0.985, -wide], [0.985, wide], [0.985 - long, wide]].map(([x, y]) => [c * x - s * y, s * x + c * y, 0.006]), mark, () => 0, SOLID);
  }
  solid.lathe(bowl, [[0.895, 0.006], [0.885, 0.006]], mark, { lines: 'round', edge: 1 });
  // N, E, S and W: their shapes come from a texture, whose place is in the line coordinate and the lightness.
  for (let k = 0; k < 4; k++) {
    const a = rad(-90 * k);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const size = 0.19;
    const corner = (x: number, y: number) => solid.point(bowl, [-0.79 * s + (c * x - s * y) * size, 0.79 * c + (s * x + c * y) * size, 0.012], [0, 0, 1], (k + (x + 1) / 2) / 4, { light: (1 - y) / 2, shine: 0 }, LETTER);
    const q = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    solid.faces.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  solid.ball(bowl, [0, 0, 0.09], 0.085, BRASS);
  solid.lathe(bowl, [[1.1, -0.09], [1.12, -0.05], [1.12, 0.07], [1.1, 0.105], [1.06, 0.12], [1.02, 0.105], [1, 0.07], [1, -0.05]], BRASS, { lines: 'round', smooth: true });
  solid.lathe(bowl, [[0, -0.98], [0.45, -0.92], [0.78, -0.75], [0.98, -0.5], [1.07, -0.25], [1.09, -0.06]], WORN, { lines: 'round', smooth: true });
  for (let i = 0; i < 16; i++) {
    const a = rad(i * 22.5 + 11.25);
    solid.ball(bowl, [1.06 * Math.cos(a), 1.06 * Math.sin(a), 0.115], 0.017, BRASS);
  }
  // The gimbal: the bowl hangs in the inner ring east and west, that ring in the outer one north and south.
  solid.lathe(inner, ring(1.235, 0.05, 0.15), BRASS, { lines: 'across', closed: true, edge: 0.02 });
  solid.lathe(outer, ring(1.42, 0.06, 0.19), BRASS, { lines: 'across', closed: true, edge: 0.02 });
  for (const s of [-1, 1]) {
    solid.rod(inner, [s * 1.1, 0, -0.02], [s * 1.22, 0, -0.02], 0.04, WORN);
    solid.ball(inner, [s * 1.275, 0, -0.02], 0.055, BRASS);
    solid.rod(outer, [0, s * 1.24, 0], [0, s * 1.4, 0], 0.046, WORN);
    solid.ball(outer, [0, s * 1.475, 0], 0.07, BRASS);
    solid.rod(whole, [s * 1.42, 0, 0], [s * 1.66, 0, 0], 0.055, WORN);
    solid.ball(whole, [s * 1.68, 0, 0], 0.1, BRASS);
  }
  // The yoke that carries it all, going down into the water.
  solid.lathe(whole, [[1.58, -0.11], [1.71, -0.11], [1.71, 0.11], [1.58, 0.11]], WORN, { lines: 'across', closed: true, from: Math.PI, to: 2 * Math.PI });
  return { points: new Float32Array(solid.points), faces: new Uint32Array(solid.faces) };
}

/** The trains of waves of the same sea: how long, how high, which way, and where each begins. */
export const WAVES: [long: number, high: number, way: number, phase: number][] = [
  [3.093, 0.1056, 3.3209, 0.4179], [3.3069, 0.1574, 3.6205, 5.0292], [2.2215, 0.0665, 3.1537, 1.0849],
  [1.7207, 0.0662, 3.4116, 5.8273], [2.27, 0.0884, 3.5785, 1.9468], [1.217, 0.0741, 3.1537, 5.3698],
  [1.3276, 0.0532, 2.8554, 3.1789], [1.0207, 0.0657, 2.9925, 0.5614], [1.3514, 0.0784, 3.0539, 5.7104],
  [0.6847, 0.0393, 3.3076, 5.3283], [0.6687, 0.0317, 2.8564, 1.0136], [0.6177, 0.0381, 3.0364, 0.2717],
  [0.5528, 0.0351, 3.318, 2.9608], [0.6272, 0.0411, 4.3826, 1.2288], [0.3712, 0.0114, 3.069, 2.2357],
  [0.4195, 0.0121, 3.0263, 3.5092], [0.4422, 0.0107, 4.0114, 4.8075], [0.4005, 0.0116, 3.7029, 2.0801],
  [0.3372, 0.013, 4.6531, 5.6291], [0.4495, 0.0148, 3.8111, 6.0309], [0.1654, 0.0028, 4.8078, 2.5787],
  [0.2357, 0.0033, 3.205, 5.139], [0.1863, 0.0026, 3.0939, 2.3978], [0.2371, 0.0028, 3.6359, 0.059],
  [0.1674, 0.0026, 3.6465, 1.8242], [0.1714, 0.0038, 2.7668, 2.6637], [0.1798, 0.0024, 3.9365, 4.2525],
  [0.0964, 0.0009, 3.652, 3.0829], [0.1006, 0.0015, 4.1792, 4.8617], [0.1073, 0.0014, 4.156, 3.0018],
  [0.1003, 0.0011, 4.2846, 1.5619], [0.1274, 0.0014, 3.6779, 3.1326], [0.0915, 0.001, 3.5161, 1.4543],
  [0.1265, 0.001, 4.0228, 0.3221],
];
