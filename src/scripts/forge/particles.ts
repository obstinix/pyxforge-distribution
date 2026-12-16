// The forge: PyxForge's boot sector as a field of points that becomes what each chapter is about.
//
// The material story is told in heat: cold iron, hot metal, cast, cooled.
//   forge   the anvil (sampled from the Blender model) with a glowing workpiece on its face
//   edit    the workpiece unfolds into boot.asm: its 47 lines, in their syntax colours
//   build   struck into the 512 bytes of boot.bin: a white-hot strip of 64 by 8 cells, one per
//           byte, brighter by the bits it holds; padding cold, the 0xAA55 signature amber
//   boot    the strip cooling onto a platter as sector 0
//   debug   memory from 0x7C00 as 32 by 16 tiles, the instruction pointer's cell in crimson
//   go      one program: everything pressed into one solid cube, the network packages amber
//   cli     the command, written in points
//   limits  the same cube as an outline: what is not there yet
//   get     the anvil again, the bar on it finished and cooled
//
// Scrolling scrubs the change from one formation to the next. Every formation is ordered along the
// same space-filling curve, so a point travels to the matching place in the next shape (a short,
// coherent path); a smooth flow field bends the paths at mid-flight, and the progress follows the
// scroll through a spring, so the metal visibly flows and re-casts rather than scattering.
// The pointer pushes points aside; dragging turns the formation with inertia; a click sends a
// shockwave through it. Reduced motion: no scrubbing, no idle drift; each chapter shows its shape.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Matrix4,
  MathUtils,
  Mesh,
  Plane,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  RingGeometry,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { BOOT_BIN } from '../../lib/bootbin';
import { ASM } from '../../lib/demo-session';

export type Tier = 'full' | 'lite' | 'still';

type Shape = { pos: Float32Array; col: Float32Array; nrm: Float32Array; hot: Float32Array; part: Float32Array };
interface Pkg {
  n: string;
  f: number;
  g: string;
  net: boolean;
}

// Where each chapter frames its shape: shift (share of the view width, + is right; wide screens
// only), turn about y, tilt about x, and scale.
const FRAME: Record<string, { shape: string; x: number; ry: number; rx: number; s: number }> = {
  forge: { shape: 'anvil', x: 0.2, ry: -0.55, rx: 0.16, s: 0.84 },
  edit: { shape: 'code', x: 0.2, ry: -0.16, rx: 0.04, s: 0.5 },
  build: { shape: 'strip', x: 0.19, ry: -0.24, rx: 0.14, s: 0.62 },
  boot: { shape: 'disk', x: 0.22, ry: -1.4, rx: 1.0, s: 0.6 },
  debug: { shape: 'memory', x: 0.22, ry: -0.4, rx: 0.85, s: 0.66 },
  go: { shape: 'cube', x: 0.22, ry: 0.62, rx: 0.42, s: 0.8 },
  cli: { shape: 'command', x: 0.2, ry: -0.25, rx: 0.05, s: 0.9 },
  limits: { shape: 'outline', x: 0, ry: 0.62, rx: 0.42, s: 1.1 },
  get: { shape: 'anvilCool', x: -0.27, ry: 0.55, rx: 0.2, s: 0.7 },
};

const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const css = (name: string, fb: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fb;

export function mount(stage: HTMLElement, tier: Tier, model: Promise<ArrayBuffer>) {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return;
  }
  // fine points, many of them: 80,000 on wide screens with a fine pointer, 30,000 elsewhere
  const N = tier === 'full' ? 80000 : 30000;
  const still = tier === 'still';
  let dpr = Math.min(devicePixelRatio, tier === 'full' ? 2 : 1.5);
  renderer.setPixelRatio(dpr);
  renderer.domElement.className = 'forge-gl';
  stage.prepend(renderer.domElement);

  const C = {
    // the lit metal is bone white in every theme: --chalk is the text colour, dark ink in the light
    // themes, which drew the anvil's lit face black there (the light themes tone the canvas down
    // with a filter instead, global.css)
    bone: new Color('#f0ebe1'),
    steel: new Color('#c4beb3'),
    iron: new Color('#8e8880'),
    heat: new Color(css('--crimson', '#e2333f')),
    spark: new Color(css('--amber', '#e8a343')),
    sage: new Color(css('--sage', '#9fb08c')),
  };

  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0, 13);
  const group = new Group();
  scene.add(group);

  // ---- shapes ----------------------------------------------------------------------------------
  const shapes: Record<string, Shape> = {};
  const make = () => ({ pos: new Float32Array(N * 3), col: new Float32Array(N * 3), nrm: new Float32Array(N * 3), hot: new Float32Array(N), part: new Float32Array(N) });
  // a point: where it is, its colour, the way its surface faces (for the light), and its heat
  // (0 is cold metal under the light; above 0 it glows on the blackbody ramp in the shader)
  const put = (s: Shape, i: number, x: number, y: number, z: number, c: Color, nx = 0, ny = 0, nz = 1, h = 0) => {
    s.hot[i] = h;
    s.pos[i * 3] = x;
    s.pos[i * 3 + 1] = y;
    s.pos[i * 3 + 2] = z;
    s.col[i * 3] = c.r;
    s.col[i * 3 + 1] = c.g;
    s.col[i * 3 + 2] = c.b;
    s.nrm[i * 3] = nx;
    s.nrm[i * 3 + 1] = ny;
    s.nrm[i * 3 + 2] = nz;
  };
  const tmpC = new Color();

  // Order a formation's points along a Morton (Z-order) curve through its own bounding box, so
  // point i of one formation and point i of the next lie in matching places: each point travels a
  // short way, and neighbours travel together.
  const order = (s: Shape) => {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < N; i++) {
      const x = s.pos[i * 3], y = s.pos[i * 3 + 1], z = s.pos[i * 3 + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const spread = (v: number) => {
      v &= 0x3ff;
      v = (v | (v << 16)) & 0x030000ff;
      v = (v | (v << 8)) & 0x0300f00f;
      v = (v | (v << 4)) & 0x030c30c3;
      return (v | (v << 2)) & 0x09249249;
    };
    const q = (v: number, a: number, b: number) => Math.min(1023, Math.max(0, Math.floor(((v - a) / Math.max(1e-6, b - a)) * 1023)));
    const key = new Float64Array(N);
    const idx = new Uint32Array(N);
    for (let i = 0; i < N; i++) {
      idx[i] = i;
      key[i] = spread(q(s.pos[i * 3], x0, x1)) * 4 + spread(q(s.pos[i * 3 + 1], y0, y1)) * 2 + spread(q(s.pos[i * 3 + 2], z0, z1));
    }
    idx.sort((a, b) => key[a] - key[b]);
    const out = make();
    for (let j = 0; j < N; j++) {
      const i = idx[j];
      for (let c = 0; c < 3; c++) {
        out.pos[j * 3 + c] = s.pos[i * 3 + c];
        out.col[j * 3 + c] = s.col[i * 3 + c];
        out.nrm[j * 3 + c] = s.nrm[i * 3 + c];
      }
      out.hot[j] = s.hot[i];
      out.part[j] = s.part[i];
    }
    return out;
  };
  // the bits set in a byte, 0..8
  const bits = (v: number) => {
    let n = 0;
    for (; v; v &= v - 1) n++;
    return n;
  };
  // a tile of points for one byte: a thin square plate, front face and edges
  const tile = (s: Shape, i: number, cx: number, cy: number, cz: number, size: number, c: Color, h: number, flat: boolean) => {
    const u = (rnd(i, 40) - 0.5) * size;
    const w = (rnd(i, 41) - 0.5) * size;
    if (flat) put(s, i, cx + u, cy + (rnd(i, 42) < 0.85 ? 0 : -0.03), cz + w, c, 0, 1, 0, h);
    else put(s, i, cx + u, cy + w, cz + (rnd(i, 42) < 0.85 ? 0 : -0.03), c, 0, 0, 1, h);
  };


  // a loose cloud: the field before the model arrives, and the start of the opening
  const cloud = (spread: number, flat = 1) => {
    const s = make();
    for (let i = 0; i < N; i++) {
      const u = rnd(i, 1) * 2 - 1;
      const t = rnd(i, 2) * Math.PI * 2;
      const r = spread * Math.cbrt(rnd(i, 3));
      const q = Math.sqrt(1 - u * u);
      tmpC.copy(C.iron).lerp(C.bone, rnd(i, 4) * 0.5);
      put(s, i, r * q * Math.cos(t), r * u * flat, r * q * Math.sin(t), tmpC, q * Math.cos(t), u, q * Math.sin(t));
    }
    return s;
  };
  shapes.cloud = order(cloud(5.5));

  // the strip: boot.bin's 512 bytes as 64 by 8 cells, struck white-hot. A byte with more bits set
  // is hotter; padding (zero bytes) is cold iron; the boot signature (the last two bytes) is amber.
  {
    const s = make();
    const pitch = 0.135;
    for (let i = 0; i < N; i++) {
      const k = i % 512;
      const v = BOOT_BIN[k];
      const col = k % 64;
      const row = Math.floor(k / 64);
      const sig = k >= 510;
      const c = sig ? C.spark : v === 0 ? C.iron : C.heat;
      const h = sig || v === 0 ? 0 : 0.5 + 0.5 * (bits(v) / 8);
      tile(s, i, (col - 31.5) * pitch, (3.5 - row) * pitch, 0, pitch * 0.78, c, h, false);
    }
    shapes.strip = order(s);
  }

  // the disk: tracks of a platter, sector 0 of track 0 (the boot sector) lit
  {
    const s = make();
    for (let i = 0; i < N; i++) {
      const tracks = 26;
      const tr = Math.floor(rnd(i, 8) * tracks);
      const r = 1.2 + (tr / tracks) * 3.2;
      const a = rnd(i, 9) * Math.PI * 2;
      const sector = Math.floor((a / (Math.PI * 2)) * 18);
      const lit = sector === 0 && tr > tracks - 6;
      const c = lit ? C.heat : tr % 4 === 0 ? C.bone : tmpC.copy(C.iron).lerp(C.steel, rnd(i, 10));
      // sector 0 is the strip, cooling as it lands: from orange toward dark red
      put(s, i, Math.cos(a) * r, (rnd(i, 11) - 0.5) * 0.04, Math.sin(a) * r, c, 0, 1, 0, lit ? 0.26 + rnd(i, 31) * 0.14 : 0);
    }
    shapes.disk = order(s);
  }

  // memory from 0x7C00: 32 columns by 16 rows of bytes; the breakpoint's row and IP marked
  let bpOffset = 0;
  const memory = () => {
    const s = make();
    const pitch = 0.25;
    for (let i = 0; i < N; i++) {
      const k = i % 512;
      const v = BOOT_BIN[k];
      const col = k % 32;
      const row = Math.floor(k / 32);
      const at = k === bpOffset;
      // the instruction pointer's cell: crimson, and raised off the grid
      const c = at ? C.heat : k >= 510 ? C.spark : v === 0 ? tmpC.copy(C.iron).multiplyScalar(0.6) : tmpC.copy(C.steel).lerp(C.bone, bits(v) / 8);
      tile(s, i, (col - 15.5) * pitch, at ? 0.22 : 0, (row - 7.5) * pitch, pitch * 0.8, c, 0, true);
    }
    return order(s);
  };
  shapes.memory = memory();

  // the cube's amber tiles on its front face, shared with its solid body
  let netTiles = 0;
  // One program: a solid cube. Its faces are tiled; a share of the tiles equal to the share of the
  // program's Go files in packages that can reach the network (from the page's GoBinary data) is
  // amber. The outline (limits) is the same cube with only its edges: what is not there yet.
  {
    let pkgs: Pkg[] = [];
    try {
      pkgs = JSON.parse(document.getElementById('gobin-data')?.textContent || '[]');
    } catch {
      /* no data: no amber */
    }
    const files = pkgs.reduce((a, p) => a + p.f, 0) || 1;
    const netShare = pkgs.filter((p) => p.net).reduce((a, p) => a + p.f, 0) / files;
    const E = 1.3; // half the side
    const T = 6; // tiles across a face
    const cube = make();
    const outline = make();
    const normals: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (let i = 0; i < N; i++) {
      const f = i % 6;
      const [nx, ny, nz] = normals[f];
      const a = (rnd(i, 50) * 2 - 1) * E;
      const b = (rnd(i, 51) * 2 - 1) * E;
      const x = nx ? nx * E : a;
      const y = ny ? ny * E : nx ? a : b;
      const z = nz ? nz * E : b;
      const ti = Math.floor(((a / E + 1) / 2) * T) + Math.floor(((b / E + 1) / 2) * T) * T;
      const net = f === 4 && ti < Math.round(netShare * T * T * 6);
      const c = net ? C.spark : tmpC.copy(C.steel).lerp(C.bone, ((ti * 7 + f) % 5) / 10);
      put(cube, i, x, y, z, c, nx, ny, nz);
      // the outline: twelve edges
      const e = i % 12;
      const t = (rnd(i, 52) * 2 - 1) * E;
      const s1 = e & 1 ? E : -E;
      const s2 = e & 2 ? E : -E;
      const axis = e >> 2;
      const ex = axis === 0 ? t : s1;
      const ey = axis === 1 ? t : axis === 0 ? s1 : s2;
      const ez = axis === 2 ? t : s2;
      put(outline, i, ex, ey, ez, tmpC.copy(C.iron).lerp(C.steel, rnd(i, 53) * 0.5), ex / E, ey / E, ez / E);
    }
    netTiles = Math.round(netShare * T * T * 6);
    shapes.cube = order(cube);
    shapes.outline = order(outline);
  }

  // text in points: boot.asm for edit, the command for cli (sampled from a canvas drawing)
  const textShape = (lines: [string, string][][], fontPx: number, width: number) => {
    const cv = document.createElement('canvas');
    const lh = fontPx * 1.32;
    cv.width = Math.ceil(fontPx * 0.62 * Math.max(...lines.map((l) => l.reduce((a, [t]) => a + t.length, 0)))) + 8;
    cv.height = Math.ceil(lh * lines.length) + 8;
    const g = cv.getContext('2d', { willReadFrequently: true })!;
    g.font = `${fontPx}px "JetBrains Mono", ui-monospace, monospace`;
    g.textBaseline = 'top';
    lines.forEach((l, row) => {
      let x = 4;
      for (const [t, colour] of l) {
        g.fillStyle = colour;
        g.fillText(t, x, 4 + row * lh);
        x += g.measureText(t).width;
      }
    });
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    const lit: number[] = [];
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 128) lit.push(x, y);
    const s = make();
    const k = width / cv.width;
    const count = lit.length / 2 || 1;
    for (let i = 0; i < N; i++) {
      const p = Math.floor(rnd(i, 19) * count) * 2;
      const x = lit[p] ?? 0;
      const y = lit[p + 1] ?? 0;
      const o = (y * cv.width + x) * 4;
      tmpC.setRGB(d[o] / 255, d[o + 1] / 255, d[o + 2] / 255);
      put(s, i, (x - cv.width / 2 + rnd(i, 20) - 0.5) * k, -(y - cv.height / 2 + rnd(i, 21) - 0.5) * k, (rnd(i, 22) - 0.5) * 0.06, tmpC);
    }
    return order(s);
  };
  const hexOf = (c: Color) => `#${c.getHexString()}`;
  const buildText = () => {
    const bone = hexOf(C.bone);
    const steel = hexOf(C.steel);
    const iron = hexOf(C.iron);
    const spark = hexOf(C.spark);
    const sage = hexOf(C.sage);
    // boot.asm, all 47 lines, coloured as the editor colours them (directives as the editor's
    // directive colour, not the accent: crimson means hot or act here). Nothing is cut mid-word at
    // the 44-column edge: a trailing comment that does not fit is left off, and a comment line
    // ends at its last whole word with an ellipsis.
    const fit = (l: string) => {
      if (l.length <= 44) return l;
      const at = l.indexOf(';');
      if (at > 0 && l.slice(0, at).trim()) return l.slice(0, at).trimEnd();
      const cut = l.lastIndexOf(' ', 43);
      return `${l.slice(0, cut > 0 ? cut : 43).trimEnd()}…`;
    };
    const lines = ASM.split('\n').map((l): [string, string][] => {
      const t = fit(l);
      if (/^\s*;/.test(t)) return [[t, steel]];
      const at = t.indexOf(';');
      const code = at >= 0 ? t.slice(0, at) : t;
      const note: [string, string][] = at >= 0 ? [[t.slice(at), steel]] : [];
      const m = code.match(/^(\s*)(\S+)(.*)$/);
      if (!m) return [[code, bone], ...note];
      const [, lead, word, rest] = m;
      const colour = /:$/.test(word) ? spark : bone; // labels amber, the rest as written
      const restCol = /"/.test(rest) ? sage : steel;
      return [[lead + word, colour], [rest, restCol], ...note];
    });
    shapes.code = textShape(lines, 22, 5.4);
    // phones: 47 lines at a phone's width are a smudge, so they get the start: block alone (bits 16
    // to sti, comments left off), a dozen lines large enough to read as code
    const first = ASM.split('\n').findIndex((l) => /^bits /.test(l));
    const last = ASM.split('\n').findIndex((l) => /^\s+sti\b/.test(l));
    shapes.codeShort = textShape(lines.slice(first, last + 1).map((l) => l.filter(([t]) => !/^\s*;/.test(t))), 22, 5.4);
    shapes.command = textShape([[['> ', iron], ['pyxforge build', bone]], [['ok     ', sage], ['boot (40ms)', steel]]], 48, 5.6);
  };
  buildText();
  void document.fonts?.load('22px "JetBrains Mono"').then(() => {
    buildText();
    wake();
    if (FRAME[from].shape === 'code' || FRAME[from].shape === 'command' || FRAME[to].shape === 'code' || FRAME[to].shape === 'command') setPair(from, to, true);
  });

  // The workpiece on the anvil's face: a bar (x along the face), its points spread over the six
  // sides in proportion to their area, each with the side's normal. Colour is set by heat(), so the
  // bar reads as metal at working temperature.
  const BAR = { x0: -0.45, x1: 0.85, y0: 0.5, y1: 0.66, z0: -0.1, z1: 0.1 };
  const workpiece = (s: Shape, from: number) => {
    const { x0, x1, y0, y1, z0, z1 } = BAR;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    const faces = [dx * dz, dx * dz, dx * dy, dx * dy, dy * dz, dy * dz];
    const total = faces.reduce((a, b) => a + b, 0);
    for (let i = from; i < N; i++) {
      let f = rnd(i, 26) * total;
      let k = 0;
      while (f > faces[k] && k < 5) f -= faces[k++];
      const u = rnd(i, 27);
      const w = rnd(i, 28);
      let x = x0 + u * dx;
      let y = y0 + w * dy;
      let z = z0 + w * dz;
      let n: [number, number, number] = [0, 1, 0];
      if (k === 0) (y = y1), (z = z0 + w * dz), (n = [0, 1, 0]);
      else if (k === 1) (y = y0), (z = z0 + w * dz), (n = [0, -1, 0]);
      else if (k === 2) (z = z1), (n = [0, 0, 1]);
      else if (k === 3) (z = z0), (n = [0, 0, -1]);
      else (x = k === 4 ? x1 : x0), (y = y0 + u * dy), (z = z0 + w * dz), (n = [k === 4 ? 1 : -1, 0, 0]);
      // hottest along the middle of the bar, cooler toward its ends
      const t = 1 - Math.abs((x - x0) / dx - 0.5) * 1.4;
      put(s, i, x, y, z, C.heat, n[0], n[1], n[2], Math.max(0.2, t) * (0.85 + rnd(i, 29) * 0.15));
    }
  };

  // the anvil, from the model: surface samples, weighted toward the big faces; the hammer too
  shapes.anvil = shapes.cloud;
  // the hammer's centre on the anvil (object space) and how many points it has
  const hammerC = new Vector3();
  let hammerN = 0;
  let anvilShown = 0;
  const loader = new GLTFLoader();
  model
    .then((buf) =>
      loader.parse(buf, '/models/', (g) => {
        const parts: { mesh: Mesh; share: number; kind: string }[] = [];
        g.scene.updateMatrixWorld(true);
        g.scene.traverse((o: Object3D) => {
          const m = o as Mesh;
          if (!m.isMesh) return;
          let p: Object3D | null = m;
          let kind = '';
          while (p && !kind) {
            if (/anvil/i.test(p.name)) kind = 'anvil';
            else if (/hammer/i.test(p.name)) kind = 'hammer';
            p = p.parent;
          }
          if (kind) parts.push({ mesh: m, share: kind === 'anvil' ? 0.8 : 0.2, kind });
        });
        if (!parts.length) return;
        const s = make();
        const v = new Vector3();
        const nv = new Vector3();
        let i = 0;
        const anvilShare = parts.filter((p) => p.kind === 'anvil').length;
        const hammerShare = parts.filter((p) => p.kind === 'hammer').length;
        // The hammer lies across the anvil's face, as a smith leaves it: the pose the model was
        // drawn with in the 3D bench (a pivot at the face's edge, turned 1.22 rad, at 0.85 scale).
        const HAMMER_POSE = new Matrix4().makeTranslation(2.05, 0.12, 0.05).multiply(new Matrix4().makeRotationZ(1.22)).multiply(new Matrix4().makeScale(0.85, 0.85, 0.85));
        const world = new Matrix4();
        for (const part of parts) {
          const share = part.kind === 'anvil' ? 0.8 / anvilShare : 0.2 / hammerShare;
          const n = Math.round(share * N * 0.94);
          const sampler = new MeshSurfaceSampler(part.mesh).build();
          for (let j = 0; j < n && i < N; j++, i++) {
            sampler.sample(v, nv);
            world.copy(part.mesh.matrixWorld);
            if (part.kind === 'hammer') world.premultiply(HAMMER_POSE);
            v.applyMatrix4(world);
            nv.transformDirection(world);
            const top = part.kind === 'anvil' && v.y > -0.05;
            // a narrow spread around one tone per part: the light and the body below give the form, so a
            // wide random spread only read as noise (the salt and pepper the anvil used to have)
            const c = part.kind === 'hammer' ? tmpC.copy(C.iron).lerp(C.steel, 0.3 + rnd(i, 23) * 0.25) : top ? tmpC.copy(C.bone).lerp(C.steel, 0.15 + rnd(i, 24) * 0.2) : tmpC.copy(C.iron).lerp(C.steel, 0.35 + rnd(i, 25) * 0.2);
            put(s, i, v.x, v.y + 0.45, v.z, c, nv.x, nv.y, nv.z);
            // the hammer's points can be carried off the anvil (and thrown: the screen-break)
            if (part.kind === 'hammer') {
              s.part[i] = 1;
              hammerC.x += v.x;
              hammerC.y += v.y + 0.45;
              hammerC.z += v.z;
              hammerN++;
            }
          }
        }
        // the solid body under the points: the same meshes, in the points' space
        for (const part of parts) {
          const g2 = part.mesh.geometry.clone();
          world.copy(part.mesh.matrixWorld);
          if (part.kind === 'hammer') world.premultiply(HAMMER_POSE);
          world.premultiply(new Matrix4().makeTranslation(0, 0.45, 0));
          g2.applyMatrix4(world);
          if (!g2.getAttribute('normal')) g2.computeVertexNormals();
          const m = new Mesh(g2, part.kind === 'hammer' ? hammerBodyMat : bodyMat);
          m.frustumCulled = false;
          body.add(m);
        }
        // the rest: the workpiece, a bar lying on the face, sampled over its surface by area
        if (hammerN) hammerC.divideScalar(hammerN);
        workpiece(s, i);
        shapes.anvil = order(s);
        // the end of the story: the same anvil, the bar on it finished and cooled to steel
        const cool = order(s);
        for (let k = 0; k < N; k++) {
          if (cool.hot[k] > 0) {
            cool.hot[k] = 0;
            cool.col[k * 3] = C.steel.r;
            cool.col[k * 3 + 1] = C.steel.g;
            cool.col[k * 3 + 2] = C.steel.b;
          }
        }
        shapes.anvilCool = cool;
        const sa = shapes.anvil;
        // the shadow sits at the anvil's feet, under its body
        let feet = Infinity;
        let cx = 0;
        for (let k = 0; k < N; k++) {
          feet = Math.min(feet, s.pos[k * 3 + 1]);
          cx += s.pos[k * 3];
        }
        shadow.position.set(cx / N, feet - 0.01, 0);
        shadow.visible = true;
        if (intro < 1 && !still) {
          // the opening: the cloud the page started with gathers into the anvil
          upload(shapes.cloud, sa);
          gathering = true;
          gatherStart = performance.now();
          wake();
        } else setPair(from, to, true);
      }),
    )
    .catch(() => {
      /* the field stays a cloud; the page is complete without it */
    });

  // ---- points ----------------------------------------------------------------------------------
  const geo = new BufferGeometry();
  const posA = new BufferAttribute(new Float32Array(N * 3), 3);
  const posB = new BufferAttribute(new Float32Array(N * 3), 3);
  const colA = new BufferAttribute(new Float32Array(N * 3), 3);
  const colB = new BufferAttribute(new Float32Array(N * 3), 3);
  const nrmA = new BufferAttribute(new Float32Array(N * 3), 3);
  const nrmB = new BufferAttribute(new Float32Array(N * 3), 3);
  const hotA = new BufferAttribute(new Float32Array(N), 1);
  const hotB = new BufferAttribute(new Float32Array(N), 1);
  const partA = new BufferAttribute(new Float32Array(N), 1);
  const partB = new BufferAttribute(new Float32Array(N), 1);
  const seed = new BufferAttribute(new Float32Array(N), 1);
  for (let i = 0; i < N; i++) seed.array[i] = rnd(i, 30);
  geo.setAttribute('position', posA);
  geo.setAttribute('posB', posB);
  geo.setAttribute('colA', colA);
  geo.setAttribute('colB', colB);
  geo.setAttribute('nrmA', nrmA);
  geo.setAttribute('nrmB', nrmB);
  geo.setAttribute('hotA', hotA);
  geo.setAttribute('hotB', hotB);
  geo.setAttribute('partA', partA);
  geo.setAttribute('partB', partB);
  geo.setAttribute('seed', seed);
  const uni = {
    uMix: { value: 0 },
    uTime: { value: 0 },
    uScatter: { value: 1.4 },
    uMouse: { value: new Vector3(999, 999, 999) },
    uMouseR: { value: 1.6 },
    uShock: { value: new Vector3(999, 999, 999) },
    uShockT: { value: 10 },
    uPulse: { value: 0 },
    uSize: { value: 30 },
    uPx: { value: 1 },
    uDrift: { value: still ? 0 : 1 },
    // the workpiece lights the metal around it (object space; weight 1 while the anvil is shown)
    uWork: { value: 1 },
    uWorkPos: { value: new Vector3(0.2, 0.58, 0) },
    // where the carried hammer is, as an offset in world space from its place on the anvil
    uHammer: { value: new Vector3() },
  };
  const mat = new ShaderMaterial({
    uniforms: uni,
    // fine round points with depth, lit like a surface: no additive bloom, no glow
    transparent: false,
    depthWrite: true,
    vertexShader: /* glsl */ `
      attribute vec3 posB;
      attribute vec3 colA;
      attribute vec3 colB;
      attribute vec3 nrmA;
      attribute vec3 nrmB;
      attribute float hotA;
      attribute float hotB;
      attribute float partA;
      attribute float partB;
      attribute float seed;
      uniform float uMix, uTime, uScatter, uMouseR, uShockT, uPulse, uSize, uPx, uDrift, uWork;
      uniform vec3 uWorkPos, uHammer;
      uniform vec3 uMouse, uShock;
      varying vec3 vCol;
      void main() {
        float t = clamp(uMix * 1.4 - seed * 0.4, 0.0, 1.0);
        t = t * t * (3.0 - 2.0 * t);
        vec3 dir = normalize(vec3(sin(seed * 91.7), cos(seed * 47.3), sin(seed * 13.1 + 1.7)) + 1e-4);
        float mid = sin(t * 3.14159);
        // mid-flight the paths bend through a smooth flow field (neighbours bend together, so the
        // metal flows rather than scatters), peaking halfway and gone at both ends
        vec3 q = mix(position, posB, 0.5);
        vec3 flow = vec3(sin(q.y * 1.3 + q.z * 0.7 + 1.1), sin(q.z * 1.1 + q.x * 0.9 + 2.3), sin(q.x * 1.2 + q.y * 0.8 + 3.7));
        vec3 p = mix(position, posB, t) + flow * mid * uScatter;
        p += dir * uPulse * (0.6 + seed * 1.4);
        p += uDrift * 0.02 * vec3(sin(uTime * 1.3 + seed * 40.0), cos(uTime * 1.1 + seed * 30.0), sin(uTime * 0.9 + seed * 20.0));
        vec4 wp = modelMatrix * vec4(p, 1.0);
        wp.xyz += uHammer * mix(partA, partB, t);
        // the pointer pushes points aside
        vec3 d = wp.xyz - uMouse;
        float f = smoothstep(uMouseR, 0.0, length(d));
        wp.xyz += normalize(d + 1e-4) * f * 0.7;
        // a click's shockwave: a ring that runs out and fades
        float sd = length(wp.xyz - uShock);
        float ring = exp(-pow((sd - uShockT * 7.0) * 2.2, 2.0)) * exp(-uShockT * 2.5);
        wp.xyz += normalize(wp.xyz - uShock + 1e-4) * ring * 0.55;
        vec4 mv = viewMatrix * wp;
        gl_Position = projectionMatrix * mv;
        // about 2 CSS pixels at the object's distance, smaller behind it, larger in front
        gl_PointSize = max(1.0, uSize * uPx / -mv.z * (1.0 + f * 0.6 + ring));
        // light: a warm key from the upper left and a cool fill from below right. Points on the far
        // side of the surface (facing away from the camera) show through the gaps, so they stay in
        // shadow; the forge's warmth only touches the silhouette.
        vec3 n = normalize(mat3(modelMatrix) * mix(nrmA, nrmB, t) + 1e-4);
        float facing = normalize(mat3(viewMatrix) * n).z;
        float key = max(dot(n, normalize(vec3(-0.55, 0.65, 0.55))), 0.0);
        float fill = max(dot(n, normalize(vec3(0.6, -0.5, 0.4))), 0.0);
        float rim = facing > 0.0 ? pow(1.0 - facing, 4.0) : 0.0;
        float back = smoothstep(-0.35, 0.15, facing);
        vec3 c = mix(colA, colB, t);
        vCol = c * (0.3 + key * 0.8 + fill * 0.12) * mix(0.32, 1.0, back) + vec3(1.0, 0.42, 0.0) * rim * 0.18;
        // the hot workpiece is a light of its own: the face and the hammer near it take its warmth
        float dw = length(p - uWorkPos);
        vCol += c * vec3(1.0, 0.45, 0.12) * exp(-dw * dw * 1.6) * uWork * 0.55 * mix(0.3, 1.0, back);
        // hot metal is not lit, it glows: its colour comes from its temperature on a blackbody ramp
        // (dark red, red, orange, straw, near white), with a slow shimmer while the scene is awake
        float h = mix(hotA, hotB, t);
        if (h > 0.01) {
          float hh = clamp(h * (0.94 + 0.06 * uDrift * sin(uTime * 2.3 + seed * 53.0)), 0.0, 1.0);
          vec3 r0 = vec3(0.227, 0.020, 0.0), r1 = vec3(0.702, 0.106, 0.0), r2 = vec3(1.0, 0.416, 0.0), r3 = vec3(1.0, 0.824, 0.478), r4 = vec3(1.0, 0.965, 0.878);
          vec3 glow = hh < 0.25 ? mix(r0, r1, hh * 4.0) : hh < 0.5 ? mix(r1, r2, (hh - 0.25) * 4.0) : hh < 0.75 ? mix(r2, r3, (hh - 0.5) * 4.0) : mix(r3, r4, (hh - 0.75) * 4.0);
          // the far side of a hot surface still shows through the gaps, dimmer
          vCol = glow * mix(0.45, 1.0, back);
        }
        vCol *= 1.0 + f * 0.25 + ring * 0.4;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vCol;
      void main() {
        // round points: the corners of the square are cut away
        vec2 d = gl_PointCoord - 0.5;
        if (dot(d, d) > 0.25) discard;
        gl_FragColor = vec4(vCol, 1.0);
      }`,
  });
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  group.add(points);

  // A soft contact shadow under the anvil's feet, so it has weight: a dark disc that falls off to
  // nothing, shown only while the anvil is (it fades with the anvil's share of the morph).
  const shadowMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uOpacity;
      void main() {
        float r = length((vUv - 0.5) * vec2(2.0, 2.0));
        float a = pow(1.0 - smoothstep(0.0, 1.0, r), 2.0) * 0.6 * uOpacity;
        gl_FragColor = vec4(0.0, 0.0, 0.0, a);
      }`,
  });
  const shadow = new Mesh(new PlaneGeometry(5.2, 2.6), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = -1;
  shadow.visible = false;
  group.add(shadow);

  // The anvil's body: the model itself, a hair inside the sampled surface, in dark forged iron, so
  // the points read as the texture of a solid thing rather than a cloud you see through. Lit by the
  // points' key and fill, a warm rim at grazing angles and the workpiece's heat. It comes and goes
  // with the anvil by an ordered dither (whole pixels, no transparency to sort): it resolves as the
  // points gather and dissolves as they leave.
  const bodyUni = {
    uOpacity: { value: 0 },
    uWork: uni.uWork,
    uWorkPos: uni.uWorkPos,
    uHammer: uni.uHammer,
    uIsHammer: { value: 0 },
  };
  const bodyVert = /* glsl */ `
    uniform vec3 uHammer;
    uniform float uIsHammer;
    varying vec3 vN;
    varying vec3 vObj;
    varying vec3 vView;
    void main() {
      vec3 p = position - normal * 0.015;
      vObj = p;
      vec4 wp = modelMatrix * vec4(p, 1.0);
      wp.xyz += uHammer * uIsHammer;
      vN = normalize(mat3(modelMatrix) * normal);
      vView = normalize(cameraPosition - wp.xyz);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`;
  const bodyFrag = /* glsl */ `
    uniform float uOpacity, uWork, uNet;
    uniform vec3 uWorkPos;
    varying vec3 vN;
    varying vec3 vObj;
    varying vec3 vView;
    float bayer2(vec2 a) { a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
    float bayer8(vec2 a) { return bayer2(0.25 * a) * 0.0625 + bayer2(0.5 * a) * 0.25 + bayer2(a); }
    void main() {
      if (bayer8(gl_FragCoord.xy) >= uOpacity) discard;
      vec3 n = normalize(vN);
      if (!gl_FrontFacing) n = -n;
      float key = max(dot(n, normalize(vec3(-0.55, 0.65, 0.55))), 0.0);
      float fill = max(dot(n, normalize(vec3(0.6, -0.5, 0.4))), 0.0);
      // the same tones and light as the points over it (iron on the sides, bone-white on the lit
      // face), a shade darker, so the points read as the grain of the metal and not as speckle
      vec3 tone = mix(vec3(0.42, 0.40, 0.375), vec3(0.78, 0.75, 0.70), smoothstep(0.55, 0.9, n.y));
      #ifdef CUBE
      // the cube: each tile the shade of its own points (steel toward bone, as the points vary), a
      // groove at its edges, so the points read as grain on a pressed face and not as speckle; the
      // tiles of the network packages amber under their amber points
      // which face, in the cube's own space (the face's axis is the largest coordinate)
      vec3 ao = abs(vObj);
      vec3 on = ao.x >= ao.y && ao.x >= ao.z ? vec3(1.0, 0.0, 0.0) : ao.y >= ao.z ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
      vec2 f = on.x > 0.5 ? vObj.yz : on.y > 0.5 ? vObj.xz : vObj.xy;
      vec2 g = (f / 1.3 + 1.0) * 3.0;
      vec2 e = abs(fract(g) - 0.5);
      float groove = smoothstep(0.47, 0.5, max(e.x, e.y));
      float ti = floor(g.x) + floor(g.y) * 6.0;
      // the face's index as the points number them: +x, -x, +y, -y, +z, -z
      float fi = on.x > 0.5 ? (vObj.x > 0.0 ? 0.0 : 1.0) : on.y > 0.5 ? (vObj.y > 0.0 ? 2.0 : 3.0) : (vObj.z > 0.0 ? 4.0 : 5.0);
      float net = fi == 4.0 && ti < uNet ? 1.0 : 0.0;
      tone = mix(vec3(0.769, 0.745, 0.702), vec3(0.941, 0.922, 0.882), mod(ti * 7.0 + fi, 5.0) / 10.0);
      tone = mix(tone, vec3(0.91, 0.64, 0.26), net);
      tone *= 1.32 * (1.0 - groove * 0.4);
      #endif
      #ifdef DISK
      // the platter: polished, its tracks a fine concentric grain; sector 0 of the outer tracks
      // (the boot sector, still cooling) warm
      float r = length(vObj.xz);
      float a = atan(vObj.z, vObj.x);
      a = a < 0.0 ? a + 6.28318 : a;
      tone = vec3(0.5, 0.49, 0.47) * (0.9 + 0.1 * sin(r * 51.0));
      float sector = smoothstep(0.0, 0.02, a) * smoothstep(0.349, 0.329, a) * smoothstep(3.55, 3.7, r);
      #endif
      vec3 col = tone * 0.62 * (0.3 + key * 0.8 + fill * 0.12);
      // a soft sheen where the key light glances off: iron, not clay
      vec3 hv = normalize(normalize(vec3(-0.55, 0.65, 0.55)) + normalize(vView));
      col += vec3(0.95, 0.9, 0.82) * pow(max(dot(n, hv), 0.0), 36.0) * 0.28;
      float fres = pow(1.0 - max(dot(n, normalize(vView)), 0.0), 3.0);
      col += vec3(0.9, 0.5, 0.25) * fres * 0.16;
      #if defined(DISK)
      col += vec3(0.7, 0.12, 0.0) * sector * 0.45;
      #else
      float dw = length(vObj - uWorkPos);
      col += vec3(1.0, 0.38, 0.08) * exp(-dw * dw * 1.8) * uWork * 0.4;
      #endif
      gl_FragColor = vec4(col, 1.0);
    }`;
  const bodyMat = new ShaderMaterial({ uniforms: bodyUni, vertexShader: bodyVert, fragmentShader: bodyFrag });
  const hammerBodyMat = new ShaderMaterial({ uniforms: { ...bodyUni, uIsHammer: { value: 1 } }, vertexShader: bodyVert, fragmentShader: bodyFrag });
  const body = new Group();
  group.add(body);

  // The same solid under two more shapes: the program's cube (go) and the platter (boot), each a
  // hair inside its points, each coming and going with its own shape by the same dither.
  const solid = (kind: 'CUBE' | 'DISK') =>
    new ShaderMaterial({
      uniforms: { uOpacity: { value: 0 }, uWork: { value: 0 }, uWorkPos: uni.uWorkPos, uHammer: uni.uHammer, uIsHammer: { value: 0 }, uNet: { value: netTiles } },
      vertexShader: bodyVert,
      fragmentShader: bodyFrag,
      defines: { [kind]: '' },
      ...(kind === 'DISK' ? { side: DoubleSide } : {}),
    });
  const cubeMat = solid('CUBE');
  const cubeBody = new Mesh(new BoxGeometry(2.6, 2.6, 2.6), cubeMat);
  // the box's own normals: the inset in the vertex shader pulls each face in by the same hair
  cubeBody.visible = false;
  group.add(cubeBody);
  const diskMat = solid('DISK');
  const diskBody = new Group();
  // a thin annulus just under the tracks' points (they sit on it, not in it): two faces and two rims
  {
    const r0 = 1.05;
    const r1 = 4.45;
    // (placed a hair outside where they end up: the shader insets every face along its normal)
    const top = new RingGeometry(r0, r1, 160, 1).rotateX(-Math.PI / 2).translate(0, -0.01, 0);
    const bottom = new RingGeometry(r0, r1, 160, 1).rotateX(Math.PI / 2).translate(0, -0.06, 0);
    const outer = new CylinderGeometry(r1, r1, 0.02, 160, 1, true).translate(0, -0.035, 0);
    const inner = new CylinderGeometry(r0, r0, 0.02, 64, 1, true).translate(0, -0.035, 0);
    for (const g of [top, bottom, outer, inner]) diskBody.add(new Mesh(g, diskMat));
  }
  diskBody.visible = false;
  group.add(diskBody);

  // Embers: sparks lifting off the hot workpiece, cooling through the blackbody ramp as they rise
  // and fading out. The only light that glows (additive), because it is the only thing that is hot;
  // they follow the forge's heat and the scene's life, so they settle when the page is at rest.
  const E = still ? 0 : tier === 'full' ? 260 : 120;
  const emberGeo = new BufferGeometry();
  const ePos = new Float32Array(E * 3);
  const eSeed = new Float32Array(E);
  for (let i = 0; i < E; i++) {
    ePos[i * 3] = BAR.x0 + rnd(i, 61) * (BAR.x1 - BAR.x0);
    ePos[i * 3 + 1] = BAR.y1;
    ePos[i * 3 + 2] = BAR.z0 + rnd(i, 62) * (BAR.z1 - BAR.z0);
    eSeed[i] = rnd(i, 63);
  }
  emberGeo.setAttribute('position', new BufferAttribute(ePos, 3));
  emberGeo.setAttribute('eSeed', new BufferAttribute(eSeed, 1));
  const emberMat = new ShaderMaterial({
    uniforms: { uTime: uni.uTime, uOn: { value: 0 }, uSize: uni.uSize, uPx: uni.uPx },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float eSeed;
      uniform float uTime, uOn, uSize, uPx;
      varying float vA;
      varying float vH;
      void main() {
        float life = fract(uTime * (0.16 + eSeed * 0.14) + eSeed * 7.31);
        vec3 p = position;
        p.y += life * (1.4 + eSeed * 1.4);
        p.x += sin(life * 5.0 + eSeed * 40.0) * 0.14 * life;
        p.z += cos(life * 4.0 + eSeed * 30.0) * 0.14 * life;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vH = 1.0 - life;
        vA = uOn * smoothstep(0.0, 0.08, life) * (1.0 - life);
        gl_PointSize = max(1.5, uSize * uPx / -mv.z * (0.9 + eSeed * 1.1));
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      varying float vH;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float a = vA * smoothstep(0.5, 0.1, r);
        if (a < 0.01) discard;
        vec3 c = mix(vec3(0.85, 0.16, 0.0), vec3(1.0, 0.86, 0.55), vH * vH) * 1.4;
        gl_FragColor = vec4(c * a, a);
      }`,
  });
  const embers = new Points(emberGeo, emberMat);
  embers.frustumCulled = false;
  embers.visible = E > 0;
  group.add(embers);

  // the two formations the points travel between, uploaded once per change of chapter
  const upload = (sa: Shape, sb: Shape) => {
    (posA.array as Float32Array).set(sa.pos);
    (posB.array as Float32Array).set(sb.pos);
    (colA.array as Float32Array).set(sa.col);
    (colB.array as Float32Array).set(sb.col);
    (nrmA.array as Float32Array).set(sa.nrm);
    (nrmB.array as Float32Array).set(sb.nrm);
    (partA.array as Float32Array).set(sa.part);
    (partB.array as Float32Array).set(sb.part);
    partA.needsUpdate = partB.needsUpdate = true;
    (hotA.array as Float32Array).set(sa.hot);
    (hotB.array as Float32Array).set(sb.hot);
    posA.needsUpdate = posB.needsUpdate = colA.needsUpdate = colB.needsUpdate = nrmA.needsUpdate = nrmB.needsUpdate = hotA.needsUpdate = hotB.needsUpdate = true;
  };
  let from = 'forge';
  let to = 'forge';
  // the shape a chapter draws: its frame's, except the code, which is short on narrow screens
  const shapeOf = (k: string) => (narrow && FRAME[k].shape === 'code' ? 'codeShort' : FRAME[k].shape);
  const setPair = (a: string, b: string, force = false) => {
    if (!force && a === from && b === to) return false;
    from = a;
    to = b;
    upload(shapes[shapeOf(a)] ?? shapes.cloud, shapes[shapeOf(b)] ?? shapes.cloud);
    return true;
  };
  // first frame: the cloud, gathering into the anvil as the page opens
  upload(shapes.cloud, shapes.cloud);
  let intro = still ? 1 : 0;
  let gathering = false;
  let gatherStart = 0;

  // ---- chapters and scroll -------------------------------------------------------------------
  // Each chapter's shape holds while its chapter is read. The change to the next one is scrubbed by
  // the scroll while the next chapter's pinned title rises into view ([data-pin], or the chapter).
  const chapters = [...document.querySelectorAll<HTMLElement>('[data-ch]')].filter((s) => FRAME[s.dataset.ch!]);
  let starts: number[] = [];
  const measure = () => {
    starts = chapters.map((s) => (s.querySelector<HTMLElement>('[data-pin]') ?? s).getBoundingClientRect().top + scrollY);
  };
  let mix = 0;
  let mixS = 0; // the spring-smoothed morph that is drawn
  const storyAt = () => {
    if (!chapters.length) return;
    const y = scrollY;
    const h = innerHeight;
    let k = 0;
    let w = 0;
    for (let i = 1; i < chapters.length; i++) {
      const a = starts[i] - h * 0.9;
      const b = starts[i] - h * 0.2;
      if (y >= b) k = i;
      else {
        if (y > a) {
          k = i - 1;
          w = still ? 0 : (y - a) / (b - a);
        }
        break;
      }
    }
    // the morph follows the scroll through a spring (0.08 a frame at 60 fps); a change of pair (a
    // chapter boundary, where both ends are at rest) starts the spring from the new value
    if (setPair(chapters[k].dataset.ch!, chapters[Math.min(k + 1, chapters.length - 1)].dataset.ch!)) mixS = w;
    mix = w;
    stage.dataset.ch = w > 0.5 ? chapters[Math.min(k + 1, chapters.length - 1)].dataset.ch! : chapters[k].dataset.ch!;
  };

  // ---- interaction ---------------------------------------------------------------------------
  const ray = new Raycaster();
  const ndc = new Vector2();
  const plane = new Plane(new Vector3(0, 0, 1), 0);
  const hit = new Vector3();
  const rot = { y: 0, x: 0, vy: 0, vx: 0 };
  let dragging = false;
  let moved = 0;
  let last = { x: 0, y: 0 };
  const toWorld = (cx: number, cy: number) => {
    ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(plane, hit);
  };
  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      const p = toWorld(e.clientX, e.clientY);
      if (p) uni.uMouse.value.copy(p);
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => uni.uMouse.value.set(999, 999, 999));
  // Where the object is on screen (a circle around its bounding sphere, updated each frame): only
  // there does the cursor offer a grab and a press start a turn. Elsewhere the canvas is inert.
  const canvas = renderer.domElement;
  const obj = { x: -1e4, y: -1e4, r: 0 };
  const onObject = (cx: number, cy: number) => Math.hypot(cx - obj.x, cy - obj.y) < obj.r;
  const MAX_TILT = MathUtils.degToRad(35);
  let lastTouch = -1e9; // when the visitor last turned it; it eases home 2.5 s later
  // The hammer can be taken off the anvil: press on it and carry it; let go after carrying it
  // and it is thrown at the glass where it was let go (forge:hammer, the screen-break), then it is
  // back on the anvil. A press that does not carry it is a strike, as anywhere on the object.
  const ham = { x: -1e4, y: -1e4, r: 0 };
  const onHammer = (cx: number, cy: number) => hammerN > 0 && anvilShown > 0.9 && Math.hypot(cx - ham.x, cy - ham.y) < ham.r;
  let carrying = false;
  let carried = 0;
  const carryAt = { x: 0, y: 0 };
  const hold = new Vector3();
  const hammerWorld = new Vector3();
  const carryPlane = new Plane(new Vector3(0, 0, 1), 0);
  const onCarryPlane = (cx: number, cy: number) => {
    ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(carryPlane, hit);
  };
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging && !carrying && e.pointerType === 'mouse') canvas.style.cursor = onObject(e.clientX, e.clientY) || onHammer(e.clientX, e.clientY) ? 'grab' : '';
    if (!carrying) return;
    const q = onCarryPlane(e.clientX, e.clientY);
    if (!q) return;
    carried += Math.abs(e.clientX - carryAt.x) + Math.abs(e.clientY - carryAt.y);
    carryAt.x = e.clientX;
    carryAt.y = e.clientY;
    uni.uHammer.value.copy(q).sub(hold).sub(hammerWorld);
    wake();
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 0 && onHammer(e.clientX, e.clientY)) {
      e.preventDefault();
      carrying = true;
      carried = 0;
      carryAt.x = e.clientX;
      carryAt.y = e.clientY;
      hammerWorld.copy(hammerC).applyMatrix4(group.matrixWorld);
      carryPlane.constant = -hammerWorld.z;
      const q = onCarryPlane(e.clientX, e.clientY);
      hold.copy(q ?? hammerWorld).sub(hammerWorld).sub(uni.uHammer.value);
      document.documentElement.classList.add('forge-dragging');
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic */
      }
      return;
    }
    if (e.button !== 0 || !onObject(e.clientX, e.clientY)) return;
    // no text selection, no native drag: the press belongs to the object
    e.preventDefault();
    dragging = true;
    moved = 0;
    last = { x: e.clientX, y: e.clientY };
    document.documentElement.classList.add('forge-dragging');
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic */
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    moved += Math.abs(dx) + Math.abs(dy);
    last = { x: e.clientX, y: e.clientY };
    rot.vy = dx * 0.006;
    rot.y += rot.vy;
    if (e.pointerType !== 'touch') {
      rot.vx = dy * 0.004;
      rot.x = MathUtils.clamp(rot.x + rot.vx, -MAX_TILT, MAX_TILT);
    }
    lastTouch = performance.now();
    canvas.style.cursor = 'grabbing';
    document.documentElement.classList.add('forge-engaged');
  });
  const up = (e: PointerEvent) => {
    if (carrying) {
      carrying = false;
      document.documentElement.classList.remove('forge-dragging');
      if (carried > 30) dispatchEvent(new CustomEvent('forge:hammer', { detail: { x: e.clientX, y: e.clientY } }));
      else {
        const p = toWorld(e.clientX, e.clientY);
        if (p) {
          uni.uShock.value.copy(p);
          uni.uShockT.value = 0;
        }
      }
      wake();
      return;
    }
    if (!dragging) return;
    dragging = false;
    document.documentElement.classList.remove('forge-dragging');
    canvas.style.cursor = onObject(e.clientX, e.clientY) ? 'grab' : '';
    lastTouch = performance.now();
    if (moved < 5) {
      const p = toWorld(e.clientX, e.clientY);
      if (p) {
        uni.uShock.value.copy(p);
        uni.uShockT.value = 0;
        dispatchEvent(new CustomEvent('forge:strike'));
      }
    }
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('lostpointercapture', () => {
    dragging = false;
    carrying = false;
    document.documentElement.classList.remove('forge-dragging');
  });

  // a shape's bounding sphere, in its own space, measured once per shape
  const sphere = new WeakMap<Shape, { c: Vector3; r: number }>();
  const boundsOf = (sh: Shape) => {
    let b = sphere.get(sh);
    if (b) return b;
    const c = new Vector3();
    const n = sh.pos.length / 3;
    for (let i = 0; i < n; i++) c.x += sh.pos[i * 3], c.y += sh.pos[i * 3 + 1], c.z += sh.pos[i * 3 + 2];
    c.divideScalar(n);
    let r2 = 0;
    for (let i = 0; i < n; i++) {
      const dx = sh.pos[i * 3] - c.x;
      const dy = sh.pos[i * 3 + 1] - c.y;
      const dz = sh.pos[i * 3 + 2] - c.z;
      r2 = Math.max(r2, dx * dx + dy * dy + dz * dz);
    }
    b = { c, r: Math.sqrt(r2) };
    sphere.set(sh, b);
    return b;
  };
  const centre = new Vector3();

  // the build log's "Build again" re-forges the strip; the debugger moves the breakpoint
  addEventListener('bench:forge', () => {
    uni.uPulse.value = still ? 0 : 1.4;
  });
  addEventListener('bench:ip', (e) => {
    const off = (e as CustomEvent<{ ip: number }>).detail.ip - 0x7c00;
    if (off < 0 || off >= 512 || off === bpOffset) return;
    bpOffset = off;
    shapes.memory = memory();
    if (FRAME[from].shape === 'memory' || FRAME[to].shape === 'memory') setPair(from, to, true);
  });

  // ---- sizing and the frame ------------------------------------------------------------------
  let shiftX = 0;
  let shiftY = 0;
  let narrow = false;
  let spanW = 1;
  let spanH = 1;
  const resize = () => {
    const w = innerWidth;
    const h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 760 ? 48 : 34;
    camera.updateProjectionMatrix();
    // point size in device pixels at unit depth: about 2 CSS px at the camera's distance (13),
    // a little larger on phones, where the object is drawn smaller
    uni.uPx.value = dpr;
    uni.uSize.value = (w < 760 ? 2.6 : 2.4) * 13;
    const span = 2 * camera.position.z * Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    const wasNarrow = narrow;
    narrow = w < 960;
    if (narrow !== wasNarrow && (FRAME[from]?.shape === 'code' || FRAME[to]?.shape === 'code')) setPair(from, to, true);
    spanW = span;
    shiftX = narrow ? 0 : span;
    // narrow screens: the copy sits over the top half, so the shape sits in the lower half
    const vSpan = 2 * camera.position.z * Math.tan(MathUtils.degToRad(camera.fov / 2));
    spanH = vSpan;
    shiftY = 0;
    measure();
  };
  addEventListener('resize', resize);
  new ResizeObserver(measure).observe(document.body);
  resize();

  const cur = { x: FRAME.forge.x, ry: FRAME.forge.ry, rx: FRAME.forge.rx, s: FRAME.forge.s, nx: 0, ny: 0, ns: 1 };
  // narrow screens: the opening's anvil sits up beside the headline; every other shape sits in the
  // lower half, under the pinned copy (shares of the view's width and height)
  const NARROW: Record<string, [number, number, number]> = { forge: [0.31, 0.33, 0.44], edit: [0, -0.3, 1.75], boot: [0, -0.25, 1], debug: [0, -0.25, 1], go: [0, -0.3, 0.75], get: [0.31, 0.24, 0.42] };
  const nar = (c: string) => NARROW[c] ?? [0, -0.17, 1];
  // Render on demand: the loop runs while something moves (the opening, a scrubbed morph, a turn,
  // a strike, the pointer) and for 3 s after, while the idle drift fades out; then it stops until
  // the next scroll, pointer move or event. It never runs in a hidden tab or under the footer.
  let t0 = performance.now();
  let raf = 0;
  let lastActive = performance.now();
  let life = 1; // the idle drift and sway, faded to nothing when the scene comes to rest
  const wake = () => {
    lastActive = performance.now();
    if (raf || document.hidden) return;
    t0 = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const near = (a: number, b: number, e = 1e-4) => Math.abs(a - b) < e;
  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, (now - t0) / 1000);
    t0 = now;
    uni.uTime.value = now / 1000;
    if (intro < 1) {
      // the opening: hold the cloud until the model is in, then gather it into the anvil
      // the gathering runs on the clock (2.4 s), not on frames, so a slow or throttled device
      // still finishes it; a visitor already past the opening does not wait for it
      if (gathering) intro = scrollY > innerHeight * 0.5 ? 1 : Math.min(1, (now - gatherStart) / 2400);
      mix = intro;
      if (intro >= 1) {
        gathering = false;
        setPair('forge', 'forge', true);
        mix = 0;
      }
    } else {
      storyAt();
      mixS += (mix - mixS) * (still ? 1 : 1 - Math.pow(0.92, dt * 60));
      if (Math.abs(mix - mixS) < 1e-4) mixS = mix;
    }
    const drawn = intro < 1 ? mix : mixS;
    uni.uMix.value = drawn;
    uni.uScatter.value = still ? 0 : 0.45;
    uni.uPulse.value *= Math.pow(0.04, dt);
    uni.uShockT.value += dt;

    // the frame blends between the two chapters' framings with the same weight as the shapes
    const A = FRAME[from];
    const B = FRAME[to];
    const k = 1 - Math.pow(0.002, dt);
    const tw = intro < 1 ? 0 : drawn;
    // the anvil's share of what is shown: the shadow and the workpiece's light follow it
    const isAnvil = (k: string) => (FRAME[k].shape === 'anvil' || FRAME[k].shape === 'anvilCool' ? 1 : 0);
    const isHot = (k: string) => (FRAME[k].shape === 'anvil' ? 1 : 0);
    const anvilW = isAnvil(from) * (1 - tw) + isAnvil(to) * tw;
    const hotW = isHot(from) * (1 - tw) + isHot(to) * tw;
    const shown = intro < 1 ? intro : anvilW;
    anvilShown = shown;
    // a hammer let go goes back to its place on the anvil
    if (!carrying) uni.uHammer.value.multiplyScalar(Math.pow(0.002, dt));
    if (!carrying && uni.uHammer.value.lengthSq() < 1e-6) uni.uHammer.value.set(0, 0, 0);
    uni.uWork.value = intro < 1 ? intro : hotW;
    shadowMat.uniforms.uOpacity.value = shown;
    // the body goes ahead of the points: gone by the time they are halfway to the next shape
    bodyUni.uOpacity.value = body.children.length ? Math.pow(shown, 3) : 0;
    body.visible = bodyUni.uOpacity.value > 0.002;
    const shapeW = (sh: string) => (intro < 1 ? 0 : (FRAME[from].shape === sh ? 1 - tw : 0) + (FRAME[to].shape === sh ? tw : 0));
    cubeMat.uniforms.uOpacity.value = Math.pow(shapeW('cube'), 3);
    cubeBody.visible = cubeMat.uniforms.uOpacity.value > 0.002;
    diskMat.uniforms.uOpacity.value = Math.pow(shapeW('disk'), 3);
    diskBody.visible = diskMat.uniforms.uOpacity.value > 0.002;
    emberMat.uniforms.uOn.value = (intro < 1 ? intro : hotW) * life;
    cur.x += (MathUtils.lerp(A.x, B.x, tw) - cur.x) * k;
    cur.ry += (MathUtils.lerp(A.ry, B.ry, tw) - cur.ry) * k;
    cur.rx += (MathUtils.lerp(A.rx, B.rx, tw) - cur.rx) * k;
    cur.s += (MathUtils.lerp(A.s, B.s, tw) - cur.s) * k;
    const [ax, ay, as] = nar(from);
    const [bx, by, bs] = nar(to);
    cur.ns += (MathUtils.lerp(as, bs, tw) - cur.ns) * k;
    cur.nx += (MathUtils.lerp(ax, bx, tw) - cur.nx) * k;
    cur.ny += (MathUtils.lerp(ay, by, tw) - cur.ny) * k;
    if (!dragging) {
      // inertia (0.92 a frame at 60 fps), then, 2.5 s after the last turn, ease home to the
      // chapter's own angle (the nearest whole turn, so it never spins back the long way)
      rot.y += rot.vy * dt * 60;
      rot.vy *= Math.pow(0.92, dt * 60);
      if (now - lastTouch > 2500) {
        const home = Math.round(rot.y / (Math.PI * 2)) * Math.PI * 2;
        const e = 1 - Math.pow(0.15, dt);
        rot.y += (home - rot.y) * e;
        rot.x += (0 - rot.x) * e;
      }
    }
    const idle = still ? 0 : Math.sin(now / 4200) * 0.08 * life;
    uni.uDrift.value = still ? 0 : life;
    group.position.x = narrow ? cur.nx * spanW : cur.x * shiftX;
    group.position.y = narrow ? cur.ny * spanH : shiftY;
    group.rotation.set(cur.rx + rot.x, cur.ry + rot.y + idle, 0, 'YXZ');
    group.scale.setScalar(cur.s * (innerWidth < 760 ? 0.6 * cur.ns : innerWidth < 960 ? 0.8 * cur.ns : 1));
    // where the object is on screen, for the grab cursor and the press
    const sa = boundsOf(shapes[FRAME[from].shape] ?? shapes.cloud);
    const sb = boundsOf(shapes[FRAME[to].shape] ?? shapes.cloud);
    group.updateMatrixWorld();
    centre.lerpVectors(sa.c, sb.c, tw).applyMatrix4(group.matrixWorld);
    const rad = MathUtils.lerp(sa.r, sb.r, tw) * group.scale.x;
    const dist = Math.max(0.1, camera.position.z - centre.z);
    centre.project(camera);
    obj.x = (centre.x * 0.5 + 0.5) * innerWidth;
    obj.y = (-centre.y * 0.5 + 0.5) * innerHeight;
    obj.r = ((rad / (dist * Math.tan(MathUtils.degToRad(camera.fov / 2)))) * innerHeight) / 2;
    // and where the hammer is, for taking it
    if (hammerN) {
      centre.copy(hammerC).applyMatrix4(group.matrixWorld).add(uni.uHammer.value);
      const hd = Math.max(0.1, camera.position.z - centre.z);
      centre.project(camera);
      ham.x = (centre.x * 0.5 + 0.5) * innerWidth;
      ham.y = (-centre.y * 0.5 + 0.5) * innerHeight;
      ham.r = ((0.75 * group.scale.x) / (hd * Math.tan(MathUtils.degToRad(camera.fov / 2))) * innerHeight) / 2;
    }
    if (!stage.classList.contains('gone')) renderer.render(scene, camera);

    // keep going while anything moves; otherwise fade the drift and stop
    const home = Math.round(rot.y / (Math.PI * 2)) * Math.PI * 2;
    const busy =
      intro < 1 ||
      mixS !== mix ||
      dragging ||
      !near(rot.vy, 0) ||
      !near(rot.y, home, 1e-3) ||
      !near(rot.x, 0, 1e-3) ||
      uni.uPulse.value > 0.005 ||
      uni.uShockT.value < 1.5 ||
      carrying ||
      uni.uHammer.value.lengthSq() > 0 ||
      !near(cur.x, MathUtils.lerp(A.x, B.x, tw)) ||
      !near(cur.ry, MathUtils.lerp(A.ry, B.ry, tw)) ||
      !near(cur.rx, MathUtils.lerp(A.rx, B.rx, tw)) ||
      !near(cur.s, MathUtils.lerp(A.s, B.s, tw)) ||
      !near(cur.ns, MathUtils.lerp(as, bs, tw)) ||
      !near(cur.nx, MathUtils.lerp(ax, bx, tw)) ||
      !near(cur.ny, MathUtils.lerp(ay, by, tw));
    if (busy) lastActive = now;
    const resting = now - lastActive > 3000;
    life = resting ? life * Math.pow(0.2, dt) : Math.min(1, life + dt * 2);
    if (stage.classList.contains('gone') && !busy) return;
    if (resting && life < 0.01 && !busy) {
      life = 0;
      return;
    }
    raf = requestAnimationFrame(frame);
  };
  const vis = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    if (!document.hidden) wake();
  };
  // anything that can change the picture wakes the loop
  addEventListener('scroll', wake, { passive: true });
  addEventListener('pointermove', wake, { passive: true });
  addEventListener('resize', wake);
  addEventListener('bench:forge', wake);
  addEventListener('bench:ip', wake);
  canvas.addEventListener('pointerdown', wake);
  document.addEventListener('visibilitychange', vis);
  vis();
  stage.classList.add('has-forge');
}
