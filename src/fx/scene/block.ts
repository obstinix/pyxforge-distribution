// The block diagram's geometry: a slab of ground cut into Voronoi columns, each column made of the
// four beds. The boundaries between beds are folded and broken by one fault.
import { BufferAttribute, BufferGeometry } from 'three';
import { rng, voronoi, type Pt } from '../fracture';

export const SIZE = { w: 9, d: 6.4 };
export const BED_COUNT = 4;

const FAULT = (x: number, z: number) => (x * 0.94 + z * 0.34 > 1.35 ? -0.42 : 0);

/** Height of the top of bed k (0 = the ground surface, 4 = the base) at a point. */
export function horizon(k: number, x: number, z: number): number {
  if (k >= BED_COUNT) return -3.3;
  const base = [0.75, -0.1, -1.15, -2.2][k];
  const fold = Math.sin(x * 0.62 + k * 0.5) * 0.3 + Math.sin(z * 0.9 - x * 0.25 + k * 1.3) * 0.16;
  const relief = k === 0 ? Math.sin(x * 1.3 + 1) * Math.cos(z * 1.1) * 0.24 : 0;
  return base + fold * (1 - k * 0.14) + relief + FAULT(x, z);
}

export function blockGeometry(seed = 11): BufferGeometry {
  const { w, d } = SIZE;
  const r = rng(seed);
  const sites: Pt[] = [];
  // A loose hexagonal packing gives columns of similar size, like cooled basalt.
  const s = 0.62;
  for (let j = 0, z = s / 2; z < d; z += s * 0.87, j++) for (let x = (j % 2 ? s : s / 2) + 0; x < w; x += s) sites.push([x + (r() - 0.5) * s * 0.55, z + (r() - 0.5) * s * 0.55]);
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const cell: number[] = []; // centre x, z; random; bed
  voronoi(sites, w, d).forEach((poly, i) => {
    const cx = sites[i][0] - w / 2;
    const cz = sites[i][1] - d / 2;
    const rand = r();
    const pts = poly.map(([x, z]) => {
      const px = x - w / 2;
      const pz = z - d / 2;
      return [px + (cx - px) * 0.012, pz + (cz - pz) * 0.012] as const;
    });
    for (let k = 0; k < BED_COUNT; k++) {
      const top = horizon(k, cx, cz);
      const bottom = horizon(k + 1, cx, cz);
      if (top - bottom < 0.02) continue;
      const put = (x: number, y: number, z: number, n: readonly [number, number, number], u: number, v: number) => {
        pos.push(x, y, z);
        nor.push(...n);
        uv.push(u, v);
        cell.push(cx, cz, rand, k);
      };
      pts.forEach((p, a) => {
        const q = pts[(a + 1) % pts.length];
        put(cx, top, cz, [0, 1, 0], cx, cz);
        put(q[0], top, q[1], [0, 1, 0], q[0], q[1]);
        put(p[0], top, p[1], [0, 1, 0], p[0], p[1]);
        put(cx, bottom, cz, [0, -1, 0], cx, cz);
        put(p[0], bottom, p[1], [0, -1, 0], p[0], p[1]);
        put(q[0], bottom, q[1], [0, -1, 0], q[0], q[1]);
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const n = [(q[1] - p[1]) / len, 0, -(q[0] - p[0]) / len] as const;
        // Along the cut faces the print runs on from column to column.
        const along = (c: readonly [number, number]) => (Math.abs(n[2]) > Math.abs(n[0]) ? c[0] : c[1]);
        put(p[0], top, p[1], n, along(p), top);
        put(q[0], top, q[1], n, along(q), top);
        put(q[0], bottom, q[1], n, along(q), bottom);
        put(p[0], top, p[1], n, along(p), top);
        put(q[0], bottom, q[1], n, along(q), bottom);
        put(p[0], bottom, p[1], n, along(p), bottom);
      });
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('aCell', new BufferAttribute(new Float32Array(cell), 4));
  return g;
}
