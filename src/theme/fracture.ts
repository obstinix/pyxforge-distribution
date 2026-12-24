// How the glass over the page breaks. One planar fracture (rays from the blow, and rings across them)
// gives the cracks in the page and the pieces it falls into, so a crack always runs exactly where
// two pieces will part. No DOM in here.

export type Pt = readonly [number, number];

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Clips a convex polygon to the side of the bisector of a and b that holds a. */
function clip(poly: Pt[], a: Pt, b: Pt): Pt[] {
  const nx = b[0] - a[0];
  const ny = b[1] - a[1];
  const c = (nx * (a[0] + b[0]) + ny * (a[1] + b[1])) / 2;
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const dp = nx * p[0] + ny * p[1] - c;
    const dq = nx * q[0] + ny * q[1] - c;
    if (dp <= 0) out.push(p);
    if (dp < 0 !== dq < 0 && dp !== dq) {
      const t = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

/** The Voronoi cells of the sites inside the rectangle 0,0 – w,h. */
export function voronoi(sites: readonly Pt[], w: number, h: number): Pt[][] {
  return sites.map((s, i) => {
    let poly: Pt[] = [[0, 0], [w, 0], [w, h], [0, h]];
    const near = sites.map((q, j) => [j, (q[0] - s[0]) ** 2 + (q[1] - s[1]) ** 2] as const).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]);
    for (const [j, d2] of near) {
      // A site farther than twice the cell's reach cannot cut it.
      const reach = Math.max(...poly.map((p) => (p[0] - s[0]) ** 2 + (p[1] - s[1]) ** 2));
      if (d2 > 4 * reach) break;
      poly = clip(poly, s, sites[j]);
    }
    return poly;
  });
}

export interface Edge {
  a: number;
  b: number;
  line: Pt[]; // the rough line from a to b
  length: number;
  border: boolean; // on the outline of the sheet, not a crack
}

export interface Fracture {
  w: number;
  h: number;
  nodes: Pt[];
  edges: Edge[];
  /** Outline of each shard, following the rough edges. */
  shards: { center: Pt; outline: Pt[] }[];
  /** Edges at each node. */
  at: number[][];
}

/** Glass breaks nearly straight: an edge only wavers a little. The ends stay where they are. */
function roughen(a: Pt, b: Pt, rand: () => number): Pt[] {
  let line: Pt[] = [a, b];
  let amp = 0.016;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const steps = len > 160 ? 4 : len > 60 ? 3 : len > 18 ? 2 : 1;
  for (let s = 0; s < steps; s++) {
    const next: Pt[] = [line[0]];
    for (let i = 0; i + 1 < line.length; i++) {
      const p = line[i];
      const q = line[i + 1];
      const k = (rand() - 0.5) * 2 * amp;
      next.push([(p[0] + q[0]) / 2 - (q[1] - p[1]) * k, (p[1] + q[1]) / 2 + (q[0] - p[0]) * k], q);
    }
    line = next;
    amp *= 1.15;
  }
  return line;
}

/**
 * Breaks a w × h sheet around a point, as a blow breaks a pane: long splits run away from it, others
 * join them in rings, close together where it was struck and far apart at the edges. The pieces are
 * the cells of points set on such rings; points at one angle in two rings share the split beside them.
 */
export function fracture(w: number, h: number, impact: Pt, count: number, seed: number): Fracture {
  const rand = rng(seed);
  const reach = Math.hypot(Math.max(impact[0], w - impact[0]), Math.max(impact[1], h - impact[1]));
  const sites: Pt[] = [];
  const rays = 9 + Math.floor(rand() * 3);
  const turn = rand() * Math.PI * 2;
  let angles = Array.from({ length: rays }, (_, i) => turn + ((i + (rand() - 0.5) * 0.45) / rays) * Math.PI * 2);
  let ring = 0;
  for (let r = reach * 0.045; r < reach * 1.1; r *= 1.3 + 28 / count, ring++) {
    for (const t of angles) {
      const far = r * (0.86 + rand() * 0.28);
      const p: Pt = [impact[0] + Math.cos(t) * far, impact[1] + Math.sin(t) * far];
      if (p[0] > 2 && p[1] > 2 && p[0] < w - 2 && p[1] < h - 2) sites.push(p);
    }
    // Farther out there is room for a new split between two old ones.
    if (ring === 1 || ring === 3) {
      const old = [...angles].sort((x, y) => x - y);
      angles = old.flatMap((t, i) => {
        const gap = (old[(i + 1) % old.length] - t + Math.PI * 4) % (Math.PI * 2);
        return rand() < 0.86 ? [t, t + gap * (0.4 + rand() * 0.2)] : [t];
      });
    }
  }
  return mosaic(sites, w, h, impact, rand);
}

/** The pieces around a set of points, with their joints and shared edges. */
function mosaic(sites: Pt[], w: number, h: number, impact: Pt, rand: () => number): Fracture {
  const cells = voronoi(sites, w, h);

  const nodes: Pt[] = [];
  const grid = new Map<string, number[]>();
  const tol = 0.75;
  const node = (p: Pt): number => {
    const gx = Math.round(p[0] / 4);
    const gy = Math.round(p[1] / 4);
    for (let x = gx - 1; x <= gx + 1; x++)
      for (let y = gy - 1; y <= gy + 1; y++)
        for (const i of grid.get(`${x},${y}`) ?? []) if (Math.hypot(nodes[i][0] - p[0], nodes[i][1] - p[1]) < tol) return i;
    const k = `${gx},${gy}`;
    grid.set(k, [...(grid.get(k) ?? []), nodes.length]);
    return nodes.push(p) - 1;
  };

  const edges: Edge[] = [];
  const byKey = new Map<string, number>();
  const onBorder = (p: Pt, q: Pt) =>
    (p[0] < 0.5 && q[0] < 0.5) || (p[1] < 0.5 && q[1] < 0.5) || (p[0] > w - 0.5 && q[0] > w - 0.5) || (p[1] > h - 0.5 && q[1] > h - 0.5);
  const own: number[][] = []; // the edges of each piece
  const shards = cells.map((poly, i) => {
    const ids = poly.map(node).filter((id, j, all) => id !== all[(j + 1) % all.length]);
    const outline: Pt[] = [];
    ids.forEach((a, j) => {
      const b = ids[(j + 1) % ids.length];
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      const key = `${lo}-${hi}`;
      let e = byKey.get(key);
      if (e === undefined) {
        const p = nodes[lo];
        const q = nodes[hi];
        const border = onBorder(p, q);
        const line = border ? [p, q] : roughen(p, q, rand);
        e = edges.push({ a: lo, b: hi, line, border, length: Math.hypot(q[0] - p[0], q[1] - p[1]) }) - 1;
        byKey.set(key, e);
      }
      const line = a === lo ? edges[e].line : [...edges[e].line].reverse();
      outline.push(...line.slice(0, -1));
    });
    own.push(ids.map((a, j) => byKey.get(`${Math.min(a, ids[(j + 1) % ids.length])}-${Math.max(a, ids[(j + 1) % ids.length])}`)!));
    return { center: sites[i], outline };
  });
  const at: number[][] = nodes.map(() => []);
  edges.forEach((e, i) => {
    at[e.a].push(i);
    at[e.b].push(i);
  });
  // A split that only cuts off a corner of the sheet would hang on nothing: the point that makes it goes.
  let from = -1;
  nodes.forEach((n, i) => {
    if (at[i].some((e) => !edges[e].border) && (from < 0 || Math.hypot(n[0] - impact[0], n[1] - impact[1]) < Math.hypot(nodes[from][0] - impact[0], nodes[from][1] - impact[1]))) from = i;
  });
  const met = new Set([from]);
  for (const n of met) for (const e of at[n] ?? []) if (!edges[e].border) met.add(edges[e].a).add(edges[e].b);
  const loose = own.findIndex((all) => all.some((e) => !edges[e].border && !met.has(edges[e].a)) && all.every((e) => edges[e].border || !met.has(edges[e].a)));
  if (loose >= 0) return mosaic(sites.filter((_, i) => i !== loose), w, h, impact, rand);
  return { w, h, nodes, edges, shards, at };
}

/**
 * The joints nearest to a point, one for each direction around it: where the first splits of a blow
 * lead. Corners of the sheet are left out, because nothing can crack there.
 */
export function around(f: Fracture, from: Pt, most = 6): number[] {
  const near = f.nodes
    .map((n, i) => ({ i, d: Math.hypot(n[0] - from[0], n[1] - from[1]), a: Math.atan2(n[1] - from[1], n[0] - from[0]) }))
    .filter((n) => f.at[n.i].some((e) => !f.edges[e].border))
    .sort((a, b) => a.d - b.d);
  const out: typeof near = [];
  for (const n of near) {
    if (out.length === most || (out.length > 2 && n.d > out[0].d * 3 + 90)) break;
    if (out.every((o) => Math.abs(Math.atan2(Math.sin(o.a - n.a), Math.cos(o.a - n.a))) > 0.7)) out.push(n);
  }
  return out.map((n) => n.i);
}

export interface Growth {
  edge: number;
  from: number; // the node the crack enters by
  start: number; // distance from the impact at which it enters
  length: number;
}

/**
 * Where cracks run from a point: the paths of least resistance over the fracture, up to a
 * distance. Later hits walk the same mosaic, so their cracks meet the earlier ones.
 */
export function grow(f: Fracture, from: Pt, reach: number, seed: number, keep = 0.78): Growth[] {
  const rand = rng(seed);
  const cost = f.edges.map((e) => (e.border ? Infinity : e.length * (0.7 + rand() * 0.6)));
  const dist = f.nodes.map(() => Infinity);
  const via = f.nodes.map(() => -1);
  const starts = around(f, from);
  if (!starts.length) return [];
  for (const s of starts) dist[s] = 0;
  const open = new Set(starts);
  while (open.size) {
    let n = -1;
    for (const i of open) if (n < 0 || dist[i] < dist[n]) n = i;
    open.delete(n);
    if (dist[n] > reach) break;
    for (const e of f.at[n]) {
      const o = f.edges[e].a === n ? f.edges[e].b : f.edges[e].a;
      const d = dist[n] + cost[e];
      if (d < dist[o]) {
        dist[o] = d;
        via[o] = e;
        open.add(o);
      }
    }
  }
  const out: Growth[] = [];
  const kept = new Set(starts);
  const order = f.nodes.map((_, i) => i).filter((i) => via[i] >= 0 && dist[i] < reach).sort((a, b) => dist[a] - dist[b]);
  for (const n of order) {
    const e = f.edges[via[n]];
    const p = e.a === n ? e.b : e.a;
    if (!kept.has(p)) continue;
    if (dist[p] > 0 && rand() > keep) continue;
    kept.add(n);
    out.push({ edge: via[n], from: p, start: dist[p], length: dist[n] - dist[p] });
  }
  return out;
}
