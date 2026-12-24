// The weight of the graph. Every package is a body on a spring, tied to the packages it is linked to: pull
// one and its neighbours feel it. With gravity on the springs let go, and the packages fall and pile up as the
// solid blocks they are. Sending them home brings the springs back.
import { axes, body, Fall, GRAVITY, type V3 } from '../block/fall';
import { ease, quatTo, type Quat, type Vec3 } from '../gl/gl';
import type { Box } from './build';
import type { GraphData } from './types';

export const FLOOR = -58;
/** How large a brick of src/block/fall.ts is here, and how much slower than bricks such large blocks fall. */
const UNIT = 7;
const SLOW = 0.62;

export class Sim {
  readonly pos: Vec3[];
  readonly vel: Vec3[];
  readonly rot: Quat[];
  readonly home: Vec3[];
  readonly r: number[];
  private neighbours: number[][];
  private fall: Fall | null = null;
  /** Seconds since the springs came back: they take hold gradually. */
  private back = 9;
  /** Some package is still turning to where it wants to look. */
  private turning = true;
  held = -1;
  hold: Vec3 = [0, 0, 0];

  constructor(graph: GraphData, private boxes: Box[]) {
    this.home = graph.nodes.map((n) => [...n.at]);
    this.pos = graph.nodes.map((n) => [...n.at]);
    this.vel = graph.nodes.map(() => [0, 0, 0]);
    this.rot = graph.nodes.map(() => [0, 0, 0, 1]);
    this.r = graph.nodes.map((n) => n.r);
    this.neighbours = graph.nodes.map(() => []);
    for (const [a, b] of graph.links) (this.neighbours[a].push(b), this.neighbours[b].push(a));
  }

  get gravity(): boolean {
    return !!this.fall;
  }

  /** From the middle of a package to the middle of its box. */
  private offset(i: number, q: Quat): Vec3 {
    const [x, y, z] = axes(q);
    const { at } = this.boxes[i];
    return [0, 1, 2].map((k) => x[k] * at[0] + y[k] * at[1] + z[k] * at[2]) as Vec3;
  }

  setGravity(on: boolean): void {
    if (on === this.gravity) return;
    if (!on) {
      this.back = 0;
      this.fall = null;
      return;
    }
    const floor = FLOOR / UNIT;
    const wide = [46 / UNIT, 36 / UNIT];
    const half = this.boxes.map((b) => b.half.map((v) => v / UNIT) as V3);
    const at = this.pos.map((p, i) => {
      const o = this.offset(i, this.rot[i]);
      return p.map((v, k) => (v + o[k]) / UNIT) as V3;
    });
    // On the way down all of it comes together. The largest drum lands upright on a free place, or it would lean
    // on whatever was there before it; the others land around it, and tumble a little, each in its own way.
    const drum = this.r.indexOf(Math.max(...this.r));
    const place = at.map((c) => [c[0] * 0.72, c[2] * 0.72]);
    const [x, z] = place[drum];
    this.fall = new Fall(
      at.map((c, i) => {
        const time = Math.sqrt((2 * Math.max(0.5, c[1] - half[i][1] - floor)) / GRAVITY);
        const off = Math.hypot(place[i][0] - x, place[i][1] - z) || 1;
        const clear = i === drum ? 0 : half[drum][0] * 1.2 + Math.hypot(half[i][0], half[i][2]);
        const out = Math.max(1, clear / off);
        const v: V3 = [(x + (place[i][0] - x) * out - c[0]) / time, 0, (z + (place[i][1] - z) * out - c[2]) / time];
        return body(c, this.rot[i], v, i === drum ? [0, 0, 0] : [Math.sin(i * 5.1) * 0.8, Math.sin(i * 1.7) * 0.4, Math.cos(i * 2.3) * 0.8]);
      }),
      { floor, x: [-wide[0], wide[0]], z: [-wide[1], wide[1]] },
      half,
    );
  }

  /** True while anything is still on its way. */
  get moving(): boolean {
    if (this.held >= 0) return true;
    return this.fall ? this.fall.moving : this.turning || this.back < 4 || this.vel.some((v) => Math.abs(v[0]) + Math.abs(v[1]) + Math.abs(v[2]) > 0.02);
  }

  /** @param facing the rotation each package would like to have */
  step(dt: number, facing: (i: number) => Quat): void {
    if (this.fall) return this.tumble(this.fall, dt);
    const n = this.pos.length;
    const steps = Math.ceil(dt / 0.012);
    const h = dt / steps;
    this.back += dt;
    const spring = Math.min(1, this.back / 1.6) ** 2 * 26;
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < n; i++) {
        const p = this.pos[i];
        const v = this.vel[i];
        const f: Vec3 = [0, 0, 0];
        for (let k = 0; k < 3; k++) f[k] = (this.home[i][k] - p[k]) * spring;
        for (const j of this.neighbours[i]) {
          const w = (j === this.held ? 9 : 2.2) / Math.sqrt(this.neighbours[i].length);
          for (let k = 0; k < 3; k++) f[k] += (this.pos[j][k] - this.home[j][k] - (p[k] - this.home[i][k])) * w;
        }
        if (i === this.held) for (let k = 0; k < 3; k++) f[k] = (this.hold[k] - p[k]) * 190 - v[k] * 22;
        for (let k = 0; k < 3; k++) v[k] += (f[k] - v[k] * 5.2) * h;
      }
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) this.pos[i][k] += this.vel[i][k] * h;
    }
    const e = ease(dt, Math.min(3, this.back * 2));
    this.turning = false;
    for (let i = 0; i < n; i++) {
      const to = facing(i);
      this.rot[i] = quatTo(this.rot[i], to, e);
      if (1 - Math.abs(this.rot[i].reduce((sum, v, k) => sum + v * to[k], 0)) > 4e-6) this.turning = true;
    }
  }

  /** Everybody looks where they want to look, at once. */
  turn(facing: (i: number) => Quat): void {
    if (!this.fall) this.rot.forEach((_, i) => (this.rot[i] = facing(i)));
  }

  private tumble(fall: Fall, dt: number): void {
    fall.bodies.forEach((b, i) => (b.hand = i === this.held ? (this.hold.map((v) => v / UNIT) as V3) : null));
    fall.step(dt * SLOW);
    fall.bodies.forEach((b, i) => {
      this.rot[i] = [...b.q];
      const o = this.offset(i, b.q);
      this.pos[i] = b.p.map((v, k) => v * UNIT - o[k]) as Vec3;
      this.vel[i] = b.v.map((v) => v * UNIT * SLOW) as Vec3;
    });
  }
}
