// The weight of the graph. Every package is a body on a spring, tied to the packages it is linked to:
// pull one and its neighbours feel it. With gravity on, the springs let go, packages fall, pile up on
// the floor and hang on their links; sending them home brings the springs back.
import { ease, quatMul, quatNorm, quatTo, type Quat, type Vec3 } from '../gl/gl';
import type { GraphData } from './types';

export const FLOOR = -58;

export class Sim {
  readonly pos: Vec3[];
  readonly vel: Vec3[];
  readonly rot: Quat[];
  readonly spin: Vec3[];
  readonly home: Vec3[];
  readonly r: number[];
  private neighbours: [number, number][][];
  private rest: number[];
  gravity = false;
  /** Seconds since the springs came back: they take hold gradually. */
  private back = 9;
  held = -1;
  hold: Vec3 = [0, 0, 0];

  constructor(private graph: GraphData) {
    this.home = graph.nodes.map((n) => [...n.at]);
    this.pos = graph.nodes.map((n) => [...n.at]);
    this.vel = graph.nodes.map(() => [0, 0, 0]);
    this.rot = graph.nodes.map(() => [0, 0, 0, 1]);
    this.spin = graph.nodes.map(() => [0, 0, 0]);
    this.r = graph.nodes.map((n) => n.r);
    this.neighbours = graph.nodes.map(() => []);
    this.rest = [];
    graph.links.forEach(([a, b], i) => {
      this.neighbours[a].push([b, i]);
      this.neighbours[b].push([a, i]);
      this.rest.push(Math.hypot(...graph.nodes[a].at.map((v, k) => v - graph.nodes[b].at[k])));
    });
  }

  setGravity(on: boolean): void {
    if (this.gravity && !on) this.back = 0;
    this.gravity = on;
    if (on) for (const s of this.spin) for (let k = 0; k < 3; k++) s[k] += (Math.random() - 0.5) * 1.2;
  }

  /** True while anything is still on its way. */
  get moving(): boolean {
    return this.gravity || this.held >= 0 || this.back < 4 || this.vel.some((v) => Math.abs(v[0]) + Math.abs(v[1]) + Math.abs(v[2]) > 0.02);
  }

  /** @param facing the rotation each package would like to have */
  step(dt: number, facing: (i: number) => Quat): void {
    const n = this.pos.length;
    const steps = Math.ceil(dt / 0.012);
    const h = dt / steps;
    this.back += dt;
    const spring = this.gravity ? 0 : Math.min(1, this.back / 1.6) ** 2 * 26;
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < n; i++) {
        const p = this.pos[i];
        const v = this.vel[i];
        const f: Vec3 = [0, 0, 0];
        for (let k = 0; k < 3; k++) f[k] = (this.home[i][k] - p[k]) * spring;
        if (this.gravity) {
          f[1] -= 46;
          // The floor is a shallow bowl: what falls gathers in a heap.
          f[0] -= p[0] * 0.55;
          f[2] -= p[2] * 0.55;
        }
        for (const [j, link] of this.neighbours[i]) {
          if (this.gravity) {
            // A link is a rope: slack until it is longer than it was.
            const d = [this.pos[j][0] - p[0], this.pos[j][1] - p[1], this.pos[j][2] - p[2]];
            const l = Math.hypot(d[0], d[1], d[2]) || 1;
            const over = l - this.rest[link] * 1.12;
            if (over > 0) for (let k = 0; k < 3; k++) f[k] += (d[k] / l) * Math.min(over, 14) * 0.9;
          } else {
            const w = (j === this.held ? 9 : 2.2) / Math.sqrt(this.neighbours[i].length);
            for (let k = 0; k < 3; k++) f[k] += (this.pos[j][k] - this.home[j][k] - (p[k] - this.home[i][k])) * w;
          }
        }
        if (i === this.held) for (let k = 0; k < 3; k++) f[k] = (this.hold[k] - p[k]) * 190 - v[k] * 22;
        const drag = this.gravity ? 0.35 : 5.2;
        for (let k = 0; k < 3; k++) v[k] += (f[k] - v[k] * drag) * h;
      }
      if (this.gravity) this.collide();
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 3; k++) this.pos[i][k] += this.vel[i][k] * h;
        if (this.gravity) {
          const w = this.spin[i];
          const q: Quat = [w[0] * h * 0.5, w[1] * h * 0.5, w[2] * h * 0.5, 0];
          const d = quatMul(q, this.rot[i]);
          this.rot[i] = quatNorm([this.rot[i][0] + d[0], this.rot[i][1] + d[1], this.rot[i][2] + d[2], this.rot[i][3] + d[3]]);
        }
      }
    }
    if (!this.gravity) for (let i = 0; i < n; i++) this.rot[i] = quatTo(this.rot[i], facing(i), ease(dt, Math.min(3, this.back * 2)));
  }

  private collide(): void {
    const n = this.pos.length;
    for (let i = 0; i < n; i++) {
      const p = this.pos[i];
      const v = this.vel[i];
      const r = this.r[i] * 0.62;
      if (p[1] - r < FLOOR) {
        p[1] = FLOOR + r;
        if (v[1] < 0) {
          const hit = -v[1];
          v[1] = hit > 3 ? hit * 0.32 : 0;
          for (const k of [0, 2]) v[k] *= 0.86;
          // It rolls the way it slides.
          this.spin[i][0] += (v[2] / r - this.spin[i][0]) * 0.2;
          this.spin[i][2] += (-v[0] / r - this.spin[i][2]) * 0.2;
          this.spin[i][1] *= 0.9;
        }
      }
      const far = Math.hypot(p[0], p[2]);
      if (far > 110) for (const k of [0, 2]) v[k] -= (p[k] / far) * (far - 110) * 0.08;
      for (let j = i + 1; j < n; j++) {
        const q = this.pos[j];
        const min = r + this.r[j] * 0.62;
        const dx = q[0] - p[0];
        const dy = q[1] - p[1];
        const dz = q[2] - p[2];
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= min * min || d2 < 1e-6) continue;
        const d = Math.sqrt(d2);
        const u = [dx / d, dy / d, dz / d];
        const mi = this.r[i] ** 3;
        const mj = this.r[j] ** 3;
        const over = min - d;
        const rel = (this.vel[j][0] - v[0]) * u[0] + (this.vel[j][1] - v[1]) * u[1] + (this.vel[j][2] - v[2]) * u[2];
        const push = rel < 0 ? -rel * 1.25 : 0;
        for (let k = 0; k < 3; k++) {
          p[k] -= u[k] * over * 0.5 * (mj / (mi + mj)) * 1.2;
          q[k] += u[k] * over * 0.5 * (mi / (mi + mj)) * 1.2;
          v[k] -= u[k] * push * (mj / (mi + mj));
          this.vel[j][k] += u[k] * push * (mi / (mi + mj));
        }
      }
    }
  }
}
