// The weight of the bricks: a small physics of boxes in space. Gravity, a floor and four walls, collisions of
// corners, edges and faces, friction, and sleep. The block on the home page is made of equal boxes, the graph's
// packages are of all sizes. No DOM and no drawing in here. Lengths are heights of a brick; y points up.
import { CELLS } from './shape';

export type V3 = [number, number, number];
export type Q = [x: number, y: number, z: number, w: number];

export interface Body {
  p: V3;
  q: Q;
  v: V3;
  /** Turning, in radians a second around each axis of the world. */
  w: V3;
  asleep: boolean;
  /** Seconds it has been nearly still. */
  calm: number;
  /** Where a hand wants it to be, while it is held. */
  hand: V3 | null;
}
export interface Room {
  floor: number;
  /** Inner sides of the walls: from, to. */
  x: [number, number];
  z: [number, number];
}
interface Contact {
  a: number; // -1 is the room
  b: number;
  p: V3;
  n: V3; // from a to b
  depth: number;
  jn: number;
  jt: [number, number];
  bounce: number;
}

export const GRAVITY = 38;
const FRICTION = 0.42;
const BOUNCE = 0.16;
const STEP = 1 / 240;

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const long = (a: V3) => Math.hypot(a[0], a[1], a[2]);

export const body = (p: V3, q: Q = [0, 0, 0, 1], v: V3 = [0, 0, 0], w: V3 = [0, 0, 0]): Body => ({ p: [...p], q: [...q], v: [...v], w: [...w], asleep: false, calm: 0, hand: null });

/**
 * The solid lets go of its bricks. Each keeps what it had of the turning, and is shaken a little; the stem is
 * knocked away inwards, one brick this way and the next that way, or it would land standing. The less there is
 * to fall, the harder the shake: on a phone the floor is right below, and the whole would only sag.
 */
export function loosen(pose: { p: V3; q: Q }[], [vy, vx]: [number, number], floor: number): Body[] {
  const height = Math.min(...pose.map(({ p }) => p[1])) - 0.5 - floor;
  const shake = Math.min(2.1, Math.max(1, 2.15 - 0.45 * height));
  return pose.map(({ p, q }, i) => {
    const [x, y] = CELLS[i];
    const kick = (x === 0 && y > 0 ? 3.4 : 0) * shake;
    const v: V3 = [vy * p[2] + p[0] * 0.9 + Math.sin(i * 7.3) * 1.7 * shake + kick, 1.5 + Math.cos(i * 3.1) * 1.5, -vy * p[0] + Math.sin(i * 4.7) * 1.4 * shake + (y % 2 ? kick : -kick)];
    return body(p, q, v, [vx * 0.5 + Math.sin(i * 5.1) * 2.6 * shake, vy + Math.sin(i * 1.7) * 1.2, Math.cos(i * 2.3) * 2.6 * shake]);
  });
}

/** The three axes of a turned box, as directions in the world. */
export function axes([x, y, z, w]: Q): [V3, V3, V3] {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
    [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
    [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
  ];
}

export class Fall {
  private ax: [V3, V3, V3][] = [];
  private contacts: Contact[] = [];
  private left = 0;
  /** Of each box: half its size, one over its mass, one over its inertia around its own axes, and how far its
      corners reach. */
  private half: V3[];
  private light: number[];
  private inv: V3[];
  private reach: number[];

  /** @param half half the size of a box: of all of them, or of each */
  constructor(readonly bodies: Body[], readonly room: Room, half: V3 | V3[]) {
    this.half = typeof half[0] === 'number' ? bodies.map(() => half as V3) : (half as V3[]);
    const size = this.half.map(([a, b, c]) => a * b * c);
    const least = Math.min(...size);
    // Large boxes are heavier, but by less than they would be: what lies under them has to bear it.
    this.light = size.map((s) => Math.cbrt(least / s));
    this.inv = this.half.map(([a, b, c], i) => [3 / (b * b + c * c), 3 / (a * a + c * c), 3 / (a * a + b * b)].map((v) => v * this.light[i]) as V3);
    this.reach = this.half.map(long);
  }

  /** True while anything is still on its way. */
  get moving(): boolean {
    return this.bodies.some((b) => !b.asleep);
  }

  wake(): void {
    for (const b of this.bodies) (b.asleep = false), (b.calm = 0);
  }

  /** Moves everything on by some seconds. */
  step(dt: number): void {
    this.left = Math.min(this.left + dt, 0.05);
    for (; this.left >= STEP; this.left -= STEP) this.once(STEP);
  }

  private once(h: number): void {
    const { bodies } = this;
    for (const b of bodies) {
      if (b.hand) {
        // A hand pulls hard, but gives way when the brick is stuck.
        for (let k = 0; k < 3; k++) b.v[k] += (Math.max(-60, Math.min(60, (b.hand[k] - b.p[k]) * 16)) - b.v[k]) * Math.min(1, h * 28);
        for (let k = 0; k < 3; k++) b.w[k] *= Math.exp(-h * 5);
        b.asleep = false;
        b.calm = 0;
      } else if (!b.asleep) {
        b.v[1] -= GRAVITY * h;
        const [air, spin] = [Math.exp(-h * 0.12), Math.exp(-h * 0.7)];
        for (let k = 0; k < 3; k++) (b.v[k] *= air), (b.w[k] *= spin);
      }
    }
    this.ax = bodies.map((b) => axes(b.q));
    this.find();
    for (let k = 0; k < 9; k++) for (const c of this.contacts) this.solve(c, h);
    const touched = new Set<number>();
    for (const c of this.contacts) (touched.add(c.a), touched.add(c.b));
    bodies.forEach((b, i) => {
      if (b.asleep) return;
      for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * h;
      const [x, y, z, w] = b.q;
      const [wx, wy, wz] = b.w;
      const q: Q = [x + 0.5 * h * (wx * w + wy * z - wz * y), y + 0.5 * h * (wy * w + wz * x - wx * z), z + 0.5 * h * (wz * w + wx * y - wy * x), w - 0.5 * h * (wx * x + wy * y + wz * z)];
      const l = Math.hypot(...q);
      b.q = [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
      const still = !b.hand && touched.has(i) && long(b.v) < 0.35 && long(b.w) < 0.35;
      b.calm = still ? b.calm + h : 0;
      if (b.calm > 0.4) {
        b.asleep = true;
        b.v = [0, 0, 0];
        b.w = [0, 0, 0];
      }
    });
  }

  // ---- where things touch ------------------------------------------------------------------------

  private corners(i: number): V3[] {
    const [x, y, z] = this.ax[i];
    const { p } = this.bodies[i];
    const [a, b, c] = this.half[i];
    const out: V3[] = [];
    for (const s of [-a, a]) for (const t of [-b, b]) for (const u of [-c, c]) out.push([p[0] + x[0] * s + y[0] * t + z[0] * u, p[1] + x[1] * s + y[1] * t + z[1] * u, p[2] + x[2] * s + y[2] * t + z[2] * u]);
    return out;
  }

  private add(a: number, b: number, p: V3, n: V3, depth: number): void {
    const v = this.speed(a, b, p);
    const into = -dot(v, n);
    this.contacts.push({ a, b, p, n, depth, jn: 0, jt: [0, 0], bounce: into > 2.2 ? into * BOUNCE : 0 });
  }

  private find(): void {
    const { bodies, room } = this;
    this.contacts = [];
    bodies.forEach((b, i) => {
      if (b.asleep) return;
      const r = this.reach[i];
      if (b.p[1] - r > room.floor && b.p[0] - r > room.x[0] && b.p[0] + r < room.x[1] && b.p[2] - r > room.z[0] && b.p[2] + r < room.z[1]) return;
      for (const c of this.corners(i)) {
        if (c[1] < room.floor) this.add(-1, i, c, [0, 1, 0], room.floor - c[1]);
        if (c[0] < room.x[0]) this.add(-1, i, c, [1, 0, 0], room.x[0] - c[0]);
        if (c[0] > room.x[1]) this.add(-1, i, c, [-1, 0, 0], c[0] - room.x[1]);
        if (c[2] < room.z[0]) this.add(-1, i, c, [0, 0, 1], room.z[0] - c[2]);
        if (c[2] > room.z[1]) this.add(-1, i, c, [0, 0, -1], c[2] - room.z[1]);
      }
    });
    for (let i = 0; i < bodies.length; i++)
      for (let j = i + 1; j < bodies.length; j++) {
        const [a, b] = [bodies[i], bodies[j]];
        if (a.asleep && b.asleep) continue;
        if (long(less(a.p, b.p)) > this.reach[i] + this.reach[j]) continue;
        const from = this.contacts.length;
        this.pair(i, j);
        if (this.contacts.length === from) continue;
        // Something that moves wakes what it hits.
        for (const [s, m] of [[a, b], [b, a]]) if (s.asleep && (m.hand || long(m.v) > 0.8)) (s.asleep = false), (s.calm = 0);
      }
  }

  /** Two boxes: the direction in which they overlap least, and the points where they do. */
  private pair(i: number, j: number): void {
    const [g, h] = [this.half[i], this.half[j]];
    const [A, B] = [this.ax[i], this.ax[j]];
    const d = less(this.bodies[j].p, this.bodies[i].p);
    const R = A.map((a) => B.map((b) => dot(a, b)));
    const dA = A.map((a) => dot(a, d));
    const dB = B.map((b) => dot(b, d));
    let best = Infinity;
    let n: V3 = [0, 1, 0];
    let kind = -1;
    for (let k = 0; k < 3; k++) {
      const over = g[k] + h[0] * Math.abs(R[k][0]) + h[1] * Math.abs(R[k][1]) + h[2] * Math.abs(R[k][2]) - Math.abs(dA[k]);
      if (over <= 0) return;
      if (over < best) (best = over), (n = A[k].map((v) => v * Math.sign(dA[k] || 1)) as V3), (kind = k);
    }
    for (let k = 0; k < 3; k++) {
      const over = h[k] + g[0] * Math.abs(R[0][k]) + g[1] * Math.abs(R[1][k]) + g[2] * Math.abs(R[2][k]) - Math.abs(dB[k]);
      if (over <= 0) return;
      // Faces of the first box are preferred a little, or the choice would flicker.
      if (over < best - 0.004) (best = over), (n = B[k].map((v) => v * Math.sign(dB[k] || 1)) as V3), (kind = 3 + k);
    }
    let edge: [number, number] | null = null;
    for (let k = 0; k < 3; k++)
      for (let l = 0; l < 3; l++) {
        const c = cross(A[k], B[l]);
        const m = long(c);
        if (m < 0.08) continue; // nearly parallel: a face says it better
        const u = c.map((v) => v / m) as V3;
        const ra = g[0] * Math.abs(dot(u, A[0])) + g[1] * Math.abs(dot(u, A[1])) + g[2] * Math.abs(dot(u, A[2]));
        const rb = h[0] * Math.abs(dot(u, B[0])) + h[1] * Math.abs(dot(u, B[1])) + h[2] * Math.abs(dot(u, B[2]));
        const s = dot(u, d);
        const over = ra + rb - Math.abs(s);
        if (over <= 0) return;
        if (over < best * 0.95 - 0.012) (best = over), (n = u.map((v) => v * Math.sign(s || 1)) as V3), (edge = [k, l]);
      }
    if (edge) return this.edges(i, j, edge, n, best);
    // A face of one box against the other: its nearest face, cut to the size of the first one.
    const first = kind < 3;
    const [r, o] = first ? [i, j] : [j, i];
    const out = (first ? n : n.map((v) => -v)) as V3; // out of the reference box
    const [X, Y] = [this.ax[r], this.ax[o]];
    const [hr, ho] = first ? [g, h] : [h, g];
    const k = kind % 3;
    const [u, v] = [(k + 1) % 3, (k + 2) % 3];
    let near = 0;
    let least = Infinity;
    for (let m = 0; m < 3; m++) for (const s of [-1, 1]) {
      const f = dot(Y[m], out) * s;
      if (f < least) (least = f), (near = m * 2 + (s > 0 ? 1 : 0));
    }
    const m = near >> 1;
    const s = near & 1 ? 1 : -1;
    const [p1, p2] = [(m + 1) % 3, (m + 2) % 3];
    const O = this.bodies[o].p;
    const C = this.bodies[r].p;
    let poly: V3[] = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [0, 1, 2].map((q) => O[q] + Y[m][q] * ho[m] * s + Y[p1][q] * ho[p1] * a + Y[p2][q] * ho[p2] * b) as V3);
    for (const [axis, size] of [[u, hr[u]], [v, hr[v]]] as const)
      for (const side of [1, -1]) {
        const next: V3[] = [];
        const at = (p: V3) => size - side * dot(less(p, C), X[axis]);
        poly.forEach((p, q) => {
          const e = poly[(q + 1) % poly.length];
          const [a, b] = [at(p), at(e)];
          if (a >= 0) next.push(p);
          if (a >= 0 !== b >= 0) next.push(p.map((c, x) => c + ((e[x] - c) * a) / (a - b)) as V3);
        });
        poly = next;
        if (!poly.length) return;
      }
    const deep = poly.map((p) => ({ p, d: hr[k] - dot(less(p, C), out) })).filter((x) => x.d > 0);
    // Four points hold a face; more only cost time.
    for (const { p, d: depth } of deep.length > 4 ? this.four(deep) : deep) this.add(i, j, p, n, depth);
  }

  private four<T extends { p: V3; d: number }>(all: T[]): T[] {
    const first = all.reduce((a, b) => (b.d > a.d ? b : a));
    const far = (from: T[]) => all.reduce((a, b) => (Math.min(...from.map((f) => long(less(b.p, f.p)))) > Math.min(...from.map((f) => long(less(a.p, f.p)))) ? b : a));
    const pick = [first];
    while (pick.length < 4) pick.push(far(pick));
    return pick;
  }

  /** Edge against edge: the point between the two where they are nearest. */
  private edges(i: number, j: number, [k, l]: [number, number], n: V3, depth: number): void {
    const [g, h] = [this.half[i], this.half[j]];
    const point = (at: V3, X: [V3, V3, V3], size: V3, along: number, s: number): V3 => {
      const p: V3 = [...at];
      for (let q = 0; q < 3; q++) {
        if (q === along) continue;
        const f = size[q] * Math.sign(dot(X[q], n)) * s;
        for (let c = 0; c < 3; c++) p[c] += X[q][c] * f;
      }
      return p;
    };
    const p = point(this.bodies[i].p, this.ax[i], g, k, 1);
    const q = point(this.bodies[j].p, this.ax[j], h, l, -1);
    const [a, b] = [this.ax[i][k], this.ax[j][l]];
    const r = less(p, q);
    const [ab, ar, br] = [dot(a, b), dot(a, r), dot(b, r)];
    const m = 1 - ab * ab;
    const s = Math.max(-g[k], Math.min(g[k], (ab * br - ar) / m));
    const t = Math.max(-h[l], Math.min(h[l], (br - ab * ar) / m));
    this.add(i, j, [0, 1, 2].map((c) => (p[c] + a[c] * s + q[c] + b[c] * t) / 2) as V3, n, depth);
  }

  // ---- what that does ----------------------------------------------------------------------------

  private speed(a: number, b: number, p: V3): V3 {
    const of = (i: number): V3 => {
      if (i < 0) return [0, 0, 0];
      const o = this.bodies[i];
      const r = less(p, o.p);
      const t = cross(o.w, r);
      return [o.v[0] + t[0], o.v[1] + t[1], o.v[2] + t[2]];
    };
    return less(of(b), of(a));
  }

  /** What a push turns: the torque taken into the box's own axes, divided by its inertia there, and back. */
  private spin(i: number, t: V3): V3 {
    const X = this.ax[i];
    const [a, b, c] = [dot(X[0], t) * this.inv[i][0], dot(X[1], t) * this.inv[i][1], dot(X[2], t) * this.inv[i][2]];
    return [X[0][0] * a + X[1][0] * b + X[2][0] * c, X[0][1] * a + X[1][1] * b + X[2][1] * c, X[0][2] * a + X[1][2] * b + X[2][2] * c];
  }

  private softness(c: Contact, d: V3): number {
    const one = (i: number) => {
      if (i < 0 || this.bodies[i].asleep) return 0;
      const t = cross(less(c.p, this.bodies[i].p), d);
      return this.light[i] + dot(t, this.spin(i, t));
    };
    return one(c.a) + one(c.b);
  }

  private push(c: Contact, d: V3, j: number): void {
    for (const [i, s] of [[c.b, j], [c.a, -j]] as const) {
      if (i < 0) continue;
      const o = this.bodies[i];
      if (o.asleep) continue;
      const J: V3 = [d[0] * s, d[1] * s, d[2] * s];
      const w = this.spin(i, cross(less(c.p, o.p), J));
      for (let k = 0; k < 3; k++) (o.v[k] += J[k] * this.light[i]), (o.w[k] += w[k]);
    }
  }

  private solve(c: Contact, h: number): void {
    const m = this.softness(c, c.n);
    if (!m) return;
    // Overlap is worked off gently, or a heap would jump apart.
    const fix = Math.min(3, (Math.max(0, c.depth - 0.012) * 0.14) / h);
    const jn = Math.max(0, c.jn + (Math.max(c.bounce, fix) - dot(this.speed(c.a, c.b, c.p), c.n)) / m);
    this.push(c, c.n, jn - c.jn);
    c.jn = jn;
    const side = Math.abs(c.n[1]) < 0.8 ? cross(c.n, [0, 1, 0]) : cross(c.n, [1, 0, 0]);
    const l = long(side);
    const t1 = side.map((v) => v / l) as V3;
    const t2 = cross(c.n, t1);
    [t1, t2].forEach((t, k) => {
      const max = FRICTION * c.jn;
      const jt = Math.max(-max, Math.min(max, c.jt[k] - dot(this.speed(c.a, c.b, c.p), t) / this.softness(c, t)));
      this.push(c, t, jt - c.jt[k]);
      c.jt[k] = jt;
    });
  }
}
