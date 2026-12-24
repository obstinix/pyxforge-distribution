// A small physics of boxes in the plane: weight, collisions with corners and spin, friction, stacking
// and sleep. Lengths are CSS pixels, y points down, angles are radians. No DOM in here.
export interface Box {
  x: number;
  y: number;
  a: number;
  vx: number;
  vy: number;
  va: number;
  w: number;
  h: number;
  /** Held or fixed bodies are moved by others' hands: they push but are not pushed. */
  held?: boolean;
  /** It can be pushed, but not turned. */
  stiff?: boolean;
  asleep?: boolean;
  /** Seconds it has been nearly still. */
  calm?: number;
  /** It touched something when the world last moved. */
  touches?: boolean;
}
export interface World {
  boxes: Box[];
  gravity: [number, number];
  /** Inner edges of the room; the top is open. */
  left: number;
  right: number;
  floor: number;
  /** Two boxes that move past each other, one in front of the other. */
  past?: (a: Box, b: Box) => boolean;
  /** Called with the speed of a hit worth noticing, and where it was. */
  hit?: (b: Box, speed: number, x: number, y: number) => void;
}

const FRICTION = 0.55;
const BOUNCE = 0.18;

type V = [number, number];
const corners = (b: Box): V[] => {
  const c = Math.cos(b.a);
  const s = Math.sin(b.a);
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as V[]).map(([i, j]) => [b.x + (c * i * b.w - s * j * b.h) / 2, b.y + (s * i * b.w + c * j * b.h) / 2]);
};
const invMass = (b: Box) => (b.held ? 0 : 1 / (b.w * b.h));
const invTurn = (b: Box) => (b.held || b.stiff ? 0 : 12 / (b.w * b.h * (b.w * b.w + b.h * b.h)));

interface Contact {
  a: Box | null; // null is the room itself
  b: Box;
  p: V;
  n: V; // from a to b
  depth: number;
  jn: number;
  jt: number;
  bounce: number;
}

/** Where two boxes overlap: the axis of least overlap and up to two points on it. */
export function touch(a: Box, b: Box): { n: V; points: { p: V; depth: number }[] } | null {
  const ca = corners(a);
  const cb = corners(b);
  let best = Infinity;
  let axis: V = [0, 0];
  let face: V[] = ca;
  let other: V[] = cb;
  let index = 0;
  let flip = 1;
  for (const [poly, against, sign] of [[ca, cb, 1], [cb, ca, -1]] as const) {
    for (let i = 0; i < 4; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % 4];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const n: V = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; // outward: corners run clockwise on screen
      let deep = Infinity;
      for (const v of against) deep = Math.min(deep, (v[0] - p[0]) * n[0] + (v[1] - p[1]) * n[1]);
      if (deep >= 0) return null;
      // A slight preference for the first box keeps the choice from flickering.
      if (-deep < best - (sign < 0 ? 0.4 : 0)) {
        best = -deep;
        axis = n;
        face = poly as V[];
        other = against as V[];
        index = i;
        flip = sign;
      }
    }
  }
  // The other box's edge that faces this side most, cut to the width of the face.
  let edge = 0;
  let least = Infinity;
  for (let i = 0; i < 4; i++) {
    const p = other[i];
    const q = other[(i + 1) % 4];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const d = ((q[1] - p[1]) * axis[0] - (q[0] - p[0]) * axis[1]) / l;
    if (d < least) {
      least = d;
      edge = i;
    }
  }
  const f0 = face[index];
  const f1 = face[(index + 1) % 4];
  const fl = Math.hypot(f1[0] - f0[0], f1[1] - f0[1]);
  const t: V = [(f1[0] - f0[0]) / fl, (f1[1] - f0[1]) / fl];
  let seg: V[] = [other[edge], other[(edge + 1) % 4]];
  for (const [o, dir] of [[f0, 1], [f1, -1]] as const) {
    const d = seg.map((v) => ((v[0] - o[0]) * t[0] + (v[1] - o[1]) * t[1]) * dir);
    if (d[0] < 0 && d[1] < 0) return null;
    if (d[0] < 0 || d[1] < 0) {
      const k = d[0] / (d[0] - d[1]);
      const m: V = [seg[0][0] + (seg[1][0] - seg[0][0]) * k, seg[0][1] + (seg[1][1] - seg[0][1]) * k];
      seg = d[0] < 0 ? [m, seg[1]] : [seg[0], m];
    }
  }
  const points = seg.map((p) => ({ p, depth: -((p[0] - f0[0]) * axis[0] + (p[1] - f0[1]) * axis[1]) })).filter((x) => x.depth > 0);
  return points.length ? { n: [axis[0] * flip, axis[1] * flip], points } : null;
}

function contacts(w: World): Contact[] {
  const out: Contact[] = [];
  const add = (a: Box | null, b: Box, n: V, points: { p: V; depth: number }[]) => {
    b.touches = true;
    if (a) a.touches = true;
    for (const { p, depth } of points) {
      const v = rel(a, b, p);
      const into = -(v[0] * n[0] + v[1] * n[1]);
      out.push({ a, b, p, n, depth, jn: 0, jt: 0, bounce: into > 140 ? into * BOUNCE : 0 });
      if (into > 260) w.hit?.(b, into, p[0], p[1]);
    }
  };
  w.boxes.forEach((b, i) => {
    const c = corners(b);
    if (!b.held && !b.asleep) {
      const wall = (n: V, d: (v: V) => number) => {
        const points = c.map((p) => ({ p, depth: d(p) })).filter((x) => x.depth > 0);
        if (points.length) add(null, b, n, points);
      };
      wall([0, -1], (v) => v[1] - w.floor);
      wall([1, 0], (v) => w.left - v[0]);
      wall([-1, 0], (v) => v[0] - w.right);
    }
    for (let j = i + 1; j < w.boxes.length; j++) {
      const o = w.boxes[j];
      const hand = (h: Box, s: Box) => h.held && !s.held && Math.hypot(h.vx, h.vy) > 30;
      if ((b.asleep || b.held) && (o.asleep || o.held) && !hand(b, o) && !hand(o, b)) continue;
      if (Math.hypot(b.x - o.x, b.y - o.y) > (Math.hypot(b.w, b.h) + Math.hypot(o.w, o.h)) / 2 || w.past?.(b, o)) continue;
      const m = touch(b, o);
      if (!m) continue;
      for (const [s, t] of [[b, o], [o, b]]) if (s.asleep && (t.held || Math.hypot(t.vx, t.vy) > 30)) (s.asleep = false), (s.calm = 0);
      add(b, o, m.n, m.points);
    }
  });
  return out;
}

function rel(a: Box | null, b: Box, p: V): V {
  const v: V = [b.vx - b.va * (p[1] - b.y), b.vy + b.va * (p[0] - b.x)];
  if (a) {
    v[0] -= a.vx - a.va * (p[1] - a.y);
    v[1] -= a.vy + a.va * (p[0] - a.x);
  }
  return v;
}

function push(c: Contact, jx: number, jy: number): void {
  const { a, b, p } = c;
  if (!b.asleep) {
    b.vx += jx * invMass(b);
    b.vy += jy * invMass(b);
    b.va += ((p[0] - b.x) * jy - (p[1] - b.y) * jx) * invTurn(b);
  }
  if (a && !a.asleep) {
    a.vx -= jx * invMass(a);
    a.vy -= jy * invMass(a);
    a.va -= ((p[0] - a.x) * jy - (p[1] - a.y) * jx) * invTurn(a);
  }
}

const softness = (c: Contact, d: V): number => {
  const one = (o: Box | null) => {
    if (!o || o.asleep) return 0;
    const r = (c.p[0] - o.x) * d[1] - (c.p[1] - o.y) * d[0];
    return invMass(o) + r * r * invTurn(o);
  };
  return one(c.a) + one(c.b);
};

/** Moves the world on by dt seconds. Returns false once everything is asleep. */
export function step(w: World, dt: number): boolean {
  if (dt <= 0) return true;
  const n = Math.max(1, Math.ceil(dt / 0.006));
  const h = dt / n;
  for (const b of w.boxes) b.touches = false;
  for (let s = 0; s < n; s++) {
    for (const b of w.boxes) {
      if (b.held || b.asleep) continue;
      b.vx += w.gravity[0] * h;
      b.vy += w.gravity[1] * h;
      const drag = Math.exp(-h * 0.25);
      b.vx *= drag;
      b.vy *= drag;
      b.va *= Math.exp(-h * 1.1);
    }
    const list = contacts(w);
    for (let k = 0; k < 10; k++) {
      for (const c of list) {
        const mn = softness(c, c.n);
        if (!mn) continue;
        const v = rel(c.a, c.b, c.p);
        // Overlap is worked off gently, or stacks would jump apart.
        const fix = Math.min(240, (Math.max(0, c.depth - 0.6) * 0.16) / h);
        const jn = Math.max(0, c.jn + (Math.max(c.bounce, fix) - (v[0] * c.n[0] + v[1] * c.n[1])) / mn);
        push(c, c.n[0] * (jn - c.jn), c.n[1] * (jn - c.jn));
        c.jn = jn;
        const t: V = [-c.n[1], c.n[0]];
        const v2 = rel(c.a, c.b, c.p);
        const max = FRICTION * c.jn;
        const jt = Math.max(-max, Math.min(max, c.jt - (v2[0] * t[0] + v2[1] * t[1]) / softness(c, t)));
        push(c, t[0] * (jt - c.jt), t[1] * (jt - c.jt));
        c.jt = jt;
      }
    }
    for (const b of w.boxes) {
      if (b.held || b.asleep) continue;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.a += b.va * h;
      const still = Math.hypot(b.vx, b.vy) < 16 && Math.abs(b.va) < 0.12 && list.some((c) => c.b === b || c.a === b);
      b.calm = still ? (b.calm ?? 0) + h : 0;
      if (b.calm > 0.45) {
        b.asleep = true;
        b.vx = b.vy = b.va = 0;
      }
    }
  }
  return w.boxes.some((b) => !b.asleep && !b.held);
}

export function wake(w: World): void {
  for (const b of w.boxes) {
    b.asleep = false;
    b.calm = 0;
  }
}
