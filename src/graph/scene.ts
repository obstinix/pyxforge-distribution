// The graph as a place. Draws every package as its files, with their text, joined by the import paths
// between them; moves the camera; and answers which package is under the pointer. It knows nothing of
// the page: src/graph/view.ts connects the two.
import { atlas } from '../gl/atlas';
import { clamp, dot, ease, lerp, length, lookAt, multiply, normal, perspective, programs, quatMul, quatYawPitch, sub, Table, type Program, type Quat, type Vec3 } from '../gl/gl';
import { build, buildLinks, pause, CH, SHEET_H, SHEET_W, type Built } from './build';
import { CHAR_FS, CHAR_VS, DUST_VS, LINK_VS, NAME_VS, PANE_FS, PANE_VS, SCREEN_FS, SCREEN_VS } from './shaders';
import { FLOOR, Sim } from './sim';
import { GROUPS, type GraphData, type SheetData } from './types';
import { glyph } from '../gl/atlas';

/** The picture of the app's window, and the terminal in it: in parts of the picture. */
export interface WindowPicture {
  /** Where the text starts, and the size of one character. */
  term: [x: number, y: number, w: number, h: number];
  /** Rows of text, where they end on the right, and a height where the terminal is empty. */
  rows: [count: number, right: number, blank: number];
}
/** A box of the canvas, in CSS pixels. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** What the page holds in front of the graph: the window, and packages as large as a box is wide. */
export interface Held {
  window: Box | null;
  front: { node: number; box: Box }[];
}
/** Where it hangs, how large it is and which way it is turned. */
interface Place {
  at: Vec3;
  w: number;
  h: number;
}

export interface Look {
  back: Vec3;
  pane: Vec3;
  line: Vec3;
  text: Vec3;
  faint: Vec3;
  strong: Vec3;
  accent: Vec3;
  groups: Vec3[];
}

/** Where the camera is: a point it looks at, the angles, and how far away it stands. */
export interface Pose {
  at: Vec3;
  yaw: number;
  pitch: number;
  far: number;
  /** Moves the picture sideways and up, in half screens, to leave room for a panel. */
  shift?: [number, number];
}

/** What of the picture is covered by other things, in CSS pixels from each side. */
export interface Room {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const FOV = 0.9;
/** Two lengths in one number: the shader takes them apart. */
const longOf = ([words, code]: [number, number]): number => Math.round(code * 256) + words * 0.499;
const mix3 = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export class Scene {
  readonly sim: Sim;
  private nodes: Table;
  private sheets: Table;
  private links: Table;
  private names: Table;
  private atlas!: WebGLTexture;
  private prog!: Record<'pane' | 'char' | 'link' | 'name' | 'dust' | 'screen', Program>;
  private vao: Record<'none' | 'char' | 'link' | 'name', WebGLVertexArrayObject>;
  private charBuffer: WebGLBuffer;
  private linkCount: number;
  private nameCount = 0;
  private groupOf: Int32Array;

  private now: Required<Pose>;
  private goal: Required<Pose>;
  private speed = 3;
  eye: Vec3 = [0, 0, 1];
  private camera = new Float32Array(16);
  private right: Vec3 = [1, 0, 0];
  private up: Vec3 = [0, 1, 0];
  private focal = 1;
  private w = 1;
  private h = 1;
  private ratio = 1;
  time = 0;
  /** 0 is source, 1 is machine code. */
  mix = 0;
  mixGoal = 0;
  hover = -1;
  chosen = -1;
  /** Groups that are drawn at full strength; the rest step back. Null shows all. */
  only: Set<string> | null = null;
  /** Packages a search found; null when there is none. */
  found: Set<number> | null = null;
  hotSheet = -1;
  /** Boxes of the picture where words of the page stand: no package is named under them. */
  quiet: [x0: number, y0: number, x1: number, y1: number][] = [];
  /** Nothing moves by itself: reduced motion. */
  still = false;
  /** The part of the work the page is talking about: a little brighter than the rest. */
  lit: string | null = null;
  /** Packages lit while nothing is pointed at: what the first screen is about. */
  path: Set<number> | null = null;
  /** Beside a text: only the packages it is about have names. */
  few = false;
  /** Seconds between two passes of the compiler's light; 0 turns it off. */
  compile = 14;
  private light: number[];
  private dim: number[];
  private fade: number[];
  private lightGoal: number[] = [];
  private dimGoal: number[] = [];
  private linkLight: number[];
  private linkDim: number[];
  private nameAlpha: number[];
  /** Where each name stands: over its package, or a line higher. */
  private nameAt: number[] = [];
  private hot: number[];
  /** How far each package is opened. */
  private open: number[];
  /** Quality: 1 is full. Falls when pictures take too long. */
  detail = 1;
  drawn = 0;
  arrive = 0;

  /** The package that becomes the program. */
  private get main(): number {
    return this.graph.nodes.findIndex((n) => n.path === 'cmd/pyxforge');
  }

  static async make(canvas: HTMLCanvasElement, graph: GraphData, sheets: SheetData, looks: [Look, Look], pose: Pose, window?: boolean): Promise<Scene> {
    // A browser that draws WebGL on the processor would crawl: it refuses here and keeps the picture.
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    if (!gl) throw new Error('no WebGL2 on a graphics card');
    // Every step here may wait for the graphics card: the page goes on between them.
    await pause();
    const compiled = programs(gl, [[PANE_VS, PANE_FS], [CHAR_VS, CHAR_FS], [LINK_VS, CHAR_FS], [NAME_VS, CHAR_FS], [DUST_VS, CHAR_FS], [SCREEN_VS, SCREEN_FS]]);
    const built = await build(graph, sheets);
    await pause();
    const s = new Scene(gl, canvas, graph, built, looks, pose, window);
    await pause();
    s.atlas = await atlas(gl);
    await pause();
    const [pane, char, link, name, dust, pic] = await compiled;
    s.prog = { pane, char, link, name, dust, screen: pic };
    return s;
  }

  private constructor(private gl: WebGL2RenderingContext, readonly canvas: HTMLCanvasElement, readonly graph: GraphData, private built: Built, private looks: [Look, Look], pose: Pose, window = false) {
    if (window) this.screen = { at: [30, -12, 44], w: 30, h: 19 };
    this.sim = new Sim(graph);
    const n = graph.nodes.length;
    this.nodes = new Table(gl, n + 1, 3); // the last is the window
    this.sheets = new Table(gl, this.built.sheets.length, 2);
    this.links = new Table(gl, graph.links.length + 1, 2);
    this.names = new Table(gl, n, 1);
    this.built.sheets.forEach((s, i) => {
      this.sheets.set(i, 0, s.x, s.y, s.z, s.scale);
      this.sheets.set(i, 1, s.yaw, s.node, 0, longOf(s.long));
    });
    this.groupOf = new Int32Array(80);
    graph.nodes.forEach((p, i) => (this.groupOf[i] = GROUPS.indexOf(p.group)));
    this.light = graph.nodes.map(() => 0);
    this.dim = graph.nodes.map(() => 0);
    this.open = graph.nodes.map(() => 0);
    this.fade = graph.nodes.map(() => 0);
    this.nameAlpha = graph.nodes.map(() => 0);
    this.linkLight = graph.links.map(() => 0);
    this.linkDim = graph.links.map(() => 0);
    this.hot = this.built.sheets.map(() => 0);
    this.now = { shift: [0, 0], ...pose, at: [...pose.at] };
    this.goal = { ...this.now, at: [...pose.at], shift: [...(pose.shift ?? [0, 0])] };

    const vao = () => gl.createVertexArray()!;
    this.vao = { none: vao(), char: vao(), link: vao(), name: vao() };
    const buffer = (data: ArrayBuffer | ArrayBufferView) => {
      const b = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data as ArrayBuffer, gl.STATIC_DRAW);
      return b;
    };
    gl.bindVertexArray(this.vao.char);
    this.charBuffer = buffer(this.built.chars);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribDivisor(i, 1);
    }
    this.groupOf[n] = GROUPS.indexOf('window');
    const link = buildLinks(graph, 0.27, this.screen ? { from: this.main, at: this.screen.at } : undefined);
    this.linkCount = link.count;
    gl.bindVertexArray(this.vao.link);
    buffer(link.data);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribIPointer(0, 4, gl.UNSIGNED_SHORT, 0, 0);
    gl.vertexAttribDivisor(0, 1);
    const letters: number[] = [];
    graph.nodes.forEach((p, i) => {
      letters.push(i, 0, glyph('█'), p.name.length);
      [...p.name].forEach((ch, k) => letters.push(i, k, glyph(ch), p.name.length));
    });
    this.nameCount = letters.length / 4;
    gl.bindVertexArray(this.vao.name);
    buffer(new Uint16Array(letters));
    gl.enableVertexAttribArray(0);
    gl.vertexAttribIPointer(0, 4, gl.UNSIGNED_SHORT, 0, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.bindVertexArray(null);
  }

  resize(w: number, h: number, ratio: number): void {
    this.ratio = ratio;
    this.w = Math.max(1, Math.round(w * ratio));
    this.h = Math.max(1, Math.round(h * ratio));
    if (this.canvas.width !== this.w || this.canvas.height !== this.h) {
      this.canvas.width = this.w;
      this.canvas.height = this.h;
    }
  }

  // ---- camera ---------------------------------------------------------------------------

  /** Sends the camera somewhere; it leaves gently and arrives gently. */
  go(pose: Partial<Pose>, speed = 3): void {
    this.speed = speed;
    if (pose.at) this.goal.at = [...pose.at];
    if (pose.yaw !== undefined) this.goal.yaw = pose.yaw;
    if (pose.pitch !== undefined) this.goal.pitch = clamp(pose.pitch, -1.2, 1.3);
    if (pose.far !== undefined) this.goal.far = clamp(pose.far, 5, 240);
    if (pose.shift) this.goal.shift = [...pose.shift];
  }
  jump(): void {
    this.now = { ...this.goal, at: [...this.goal.at], shift: [...this.goal.shift] };
  }
  get pose(): Required<Pose> {
    return this.goal;
  }
  get seen(): Required<Pose> {
    return this.now;
  }
  turn(dx: number, dy: number): void {
    this.speed = Math.max(this.speed, 9);
    this.goal.yaw -= dx * 0.0052;
    this.goal.pitch = clamp(this.goal.pitch + dy * 0.0042, -0.5, 1.3);
  }
  pan(dx: number, dy: number): void {
    const k = (this.now.far / this.focal) * this.ratio;
    for (let i = 0; i < 3; i++) this.goal.at[i] += (-this.right[i] * dx + this.up[i] * dy) * k;
  }
  zoom(by: number): void {
    this.speed = Math.max(this.speed, 7);
    this.goal.far = clamp(this.goal.far * by, 6, 240);
  }

  /** Moves the picture so that its middle is the middle of what is free. */
  private shiftFor(room: Room): [number, number] {
    const [w, h] = [this.w / this.ratio, this.h / this.ratio];
    return [1 - (room.left + w - room.right) / w, (room.top + h - room.bottom) / h - 1];
  }

  /** The pose from which every package, or some, can be seen, in the part of the picture that is free. */
  poseAll(yaw: number, pitch: number, room: Room, some?: Set<number> | null): Pose {
    const [w, h] = [this.w / this.ratio, this.h / this.ratio];
    const shift = this.shiftFor(room);
    const f = this.focalFor(w, h) / 1;
    const half: [number, number] = [(w - room.left - room.right) / 2, (h - room.top - room.bottom) / 2];
    const back: Vec3 = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const right = normal([back[2], 0, -back[0]]);
    const up: Vec3 = [back[1] * right[2] - back[2] * right[1], back[2] * right[0] - back[0] * right[2], back[0] * right[1] - back[1] * right[0]];
    const at: Vec3 = [0, 0, 0];
    let far = 120;
    // A few rounds: centre what is seen, then stand as far back as the widest package asks.
    for (let k = 0; k < 14; k++) {
      let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
      for (let i = 0; i < this.graph.nodes.length; i++) {
        if (some?.size && !some.has(i)) continue;
        const d = sub(this.graph.nodes[i].at, at);
        const z = Math.max(8, far - dot(d, back));
        const r = this.sim.r[i] * 0.8;
        x0 = Math.min(x0, ((dot(d, right) - r) * f) / z);
        x1 = Math.max(x1, ((dot(d, right) + r) * f) / z);
        y0 = Math.min(y0, ((dot(d, up) - r) * f) / z);
        y1 = Math.max(y1, ((dot(d, up) + r * 1.5) * f) / z);
      }
      for (let j = 0; j < 3; j++) at[j] += ((right[j] * (x0 + x1)) / 2 + (up[j] * (y0 + y1)) / 2) * (far / f) * 0.7;
      far *= 1 + (Math.max((x1 - x0) / 2 / half[0], (y1 - y0) / 2 / half[1]) - 1) * 0.6;
    }
    return { at, yaw, pitch, far, shift };
  }

  /** How much stands in the way when some packages are looked at from a pose: 0 is a clear view. */
  hidden(pose: Pose, some: Set<number>): number {
    const eye: Vec3 = [pose.at[0] + Math.sin(pose.yaw) * Math.cos(pose.pitch) * pose.far, pose.at[1] + Math.sin(pose.pitch) * pose.far, pose.at[2] + Math.cos(pose.yaw) * Math.cos(pose.pitch) * pose.far];
    let sum = 0;
    this.graph.nodes.forEach((n, j) => {
      if (some.has(j)) return;
      const from = sub(n.at, eye);
      if (length(from) < n.r + 26) sum += 3;
      for (const i of some) {
        const way = sub(this.graph.nodes[i].at, eye);
        const long = length(way);
        const along = dot(from, way) / long;
        if (along <= 0 || along >= long - 2) continue;
        const off = length(sub(from, way.map((v) => (v / long) * along) as Vec3));
        if (off < n.r * 0.85 + 2) sum++;
      }
    });
    return sum;
  }

  /** The pose that shows one package so that its text can be read: its front sheet, whole, in what is free. */
  poseFor(i: number, room: Room): Pose {
    // Where it is going to be: it may still be on its way back from a pull.
    const p = this.sim.gravity ? this.sim.pos[i] : this.sim.home[i];
    const n = this.graph.nodes[i];
    const drum = n.files.length > 8;
    const [w, h] = [this.w / this.ratio, this.h / this.ratio];
    const free = [w - room.left - room.right, h - room.top - room.bottom];
    const shift = this.shiftFor(room);
    const f = this.focalFor(w, h);
    // A line of text is never taller than 23 pixels, and smaller when the sheet would not fit.
    const line = Math.min(23, (free[0] * 0.86 * CH) / SHEET_W, (free[1] * 0.74 * CH) / SHEET_H);
    // Come from the side the camera is already on, a little above.
    let yaw = this.goal.yaw;
    const from = Math.atan2(this.eye[0] - p[0], this.eye[2] - p[2]);
    if (Number.isFinite(from)) yaw = from + Math.round((this.goal.yaw - from) / (2 * Math.PI)) * 2 * Math.PI;
    if (drum) return { at: [...p], yaw, pitch: 0.06, far: n.r * 0.8 + (f * CH * 0.6) / Math.min(13, line), shift };
    // The largest file is in front, down and to the left of the others.
    const k = (n.files.length - 1) / 2;
    const at: Vec3 = [p[0] + Math.cos(yaw) * -k * 0.4 + Math.sin(yaw) * k * 1.25, p[1] - k * 0.32, p[2] + Math.sin(yaw) * k * 0.4 + Math.cos(yaw) * k * 1.25];
    return { at, yaw, pitch: 0.06, far: (f * CH) / line, shift };
  }

  project(p: Vec3): { x: number; y: number; z: number; px: number } {
    const m = this.camera;
    const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    const x = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w;
    const y = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w;
    return { x: ((x * 0.5 + 0.5) * this.w) / this.ratio, y: ((0.5 - y * 0.5) * this.h) / this.ratio, z: w, px: this.focal / w / this.ratio };
  }

  /** The nearest package under a point of the canvas, or -1. */
  pick(x: number, y: number, slack = 0): number {
    let best = -1;
    let score = Infinity;
    for (let i = 0; i < this.sim.pos.length; i++) {
      if (this.fade[i] < 0.5 || this.dim[i] > 0.7) continue;
      const s = this.project(this.sim.pos[i]);
      if (s.z < 1) continue;
      const r = Math.max(9 + slack, this.sim.r[i] * s.px * 0.72);
      const d = Math.hypot(s.x - x, (s.y - y) * 1.1);
      if (d > r) continue;
      // Of several, the one whose centre is close and which stands in front.
      const v = d / r + s.z * 0.012;
      if (v < score) {
        score = v;
        best = i;
      }
    }
    return best;
  }

  /** A point in space under the pointer, at the depth of a package. */
  under(x: number, y: number, depth: Vec3): Vec3 {
    const back = normal(sub(this.eye, this.now.at));
    const d = dot(sub(this.eye, depth), back);
    const k = (d / this.focal) * this.ratio;
    const cx = (x * this.ratio - (this.w * (1 - this.now.shift[0])) / 2) / this.ratio;
    const cy = (y * this.ratio - (this.h * (1 + this.now.shift[1])) / 2) / this.ratio;
    return [0, 1, 2].map((i) => this.eye[i] - back[i] * d + (this.right[i] * cx - this.up[i] * cy) * k) as Vec3;
  }

  neighbours(i: number): Set<number> {
    const s = new Set<number>([i]);
    for (const [a, b] of this.graph.links) {
      if (a === i) s.add(b);
      if (b === i) s.add(a);
    }
    return s;
  }

  // ---- a picture ------------------------------------------------------------------------

  /** True while brightness is still on its way somewhere. */
  get fading(): boolean {
    return this.graph.nodes.some((_, i) => Math.abs(this.light[i] - this.lightGoal[i]) + Math.abs(this.dim[i] - this.dimGoal[i]) > 0.02);
  }

  sheetOf(node: number, file: number): number {
    return this.built.firstSheet[node] + file;
  }

  update(dt: number): void {
    if (!this.still) this.time += dt;
    this.arrive = Math.min(1, this.arrive + dt / 2.4);
    this.mix += (this.mixGoal - this.mix) * ease(dt, 2.2);
    if (Math.abs(this.mix - this.mixGoal) < 0.002) this.mix = this.mixGoal;

    const e = ease(dt, this.speed);
    this.now.yaw += (this.goal.yaw - this.now.yaw) * e;
    this.now.pitch += (this.goal.pitch - this.now.pitch) * e;
    this.now.far += (this.goal.far - this.now.far) * e;
    for (let k = 0; k < 3; k++) this.now.at[k] += (this.goal.at[k] - this.now.at[k]) * e;
    for (let k = 0; k < 2; k++) this.now.shift[k] += (this.goal.shift[k] - this.now.shift[k]) * e;
    this.look();
    this.hold();

    this.sim.step(dt, (i) => this.facing(i));

    // What is lit: the package under the pointer or the chosen one, and what it is linked to.
    const focus = this.hover >= 0 ? this.hover : this.chosen >= 0 ? this.chosen : this.found || this.sim.gravity || !this.lead ? -1 : this.lead.node;
    const near = focus < 0 ? null : focus === this.lead?.node && this.hover < 0 && this.chosen < 0 ? this.lead.uses : this.neighbours(focus);
    const path = focus < 0 && !this.lit && !this.found && !this.sim.gravity ? this.path : null;
    const quick = ease(dt, 9);
    const shell = this.graph.nodes.findIndex((n) => n.path === 'internal/ui/shell');
    // The compiler's clock: which level is being built now.
    const clock = this.compile && this.arrive >= 1 && focus < 0 ? ((this.time * 1.55) % (this.compile * 1.55)) - 1.5 : -9;
    this.graph.nodes.forEach((n, i) => {
      const off = (this.only && !this.only.has(n.group)) || (this.found && !this.found.has(i));
      let dim = off ? 0.92 : this.aside && this.front.has(i) ? 0.62 : near && !near.has(i) ? (this.lead?.uses === near ? 0.22 : 0.55) : this.lit && n.group !== this.lit ? (length(sub(this.sim.pos[i], this.eye)) < this.now.far * 0.62 ? 1.15 : 0.34) : path && !path.has(i) ? (this.front.size ? 0.84 : 0.45) : 0;
      // What stands behind the page's words is only a shadow there.
      const seen = this.quiet.length && i !== focus ? this.project(this.sim.pos[i]) : null;
      if (seen && this.quiet.some((q) => seen.x > q[0] && seen.x < q[2] && seen.y > q[1] && seen.y < q[3])) dim = Math.max(dim, 1.12);
      this.dimGoal[i] = dim;
      this.dim[i] += (dim - this.dim[i]) * quick;
      this.lightGoal[i] = Math.max(i === this.hover || i === this.chosen ? 1 : near?.has(i) ? (this.whole ? 1 : 0.4) : this.lit === n.group ? 0.45 : this.front.has(i) ? 0.7 : path?.has(i) ? 0.85 : this.whole && !off ? 0.75 : focus < 0 && !this.path && !off ? 0.3 : 0, Math.exp(-((clock - n.level) ** 2) * 3.2) * 0.95);
      this.light[i] += (this.lightGoal[i] - this.light[i]) * quick;
      // On arrival the graph is assembled from the window outwards.
      const wait = i === shell ? 0 : 0.12 + 0.6 * clamp(length(sub(n.at, this.graph.nodes[shell].at)) / 90, 0, 1);
      this.since[i] = (this.since[i] ?? 9) + dt;
      this.fade[i] = clamp((this.arrive - wait) / 0.22, 0, 1) * (this.still ? 1 : clamp(this.since[i] / 0.4, 0, 1));
      this.open[i] += (Number(i === this.chosen) - this.open[i]) * ease(dt, 5);
      const grow = 1 - (1 - this.fade[i]) ** 3;
      const p = this.sim.pos[i];
      this.nodes.set(i, 0, p[0], p[1] - (1 - grow) * 14, p[2], 0.35 + 0.65 * grow);
      const q = this.sim.rot[i];
      this.nodes.set(i, 1, q[0], q[1], q[2], q[3]);
      this.nodes.set(i, 2, this.light[i], this.dim[i], i === this.chosen ? 1 : 0, grow);
    });
    this.built.sheets.forEach((s, i) => {
      const goal = i === this.hotSheet ? 1 : 0;
      this.hot[i] += (goal - this.hot[i]) * quick;
      const out = this.hot[i];
      if (this.graph.nodes[s.node].files.length > 8) this.sheets.set(i, 0, s.x + Math.sin(s.yaw) * out * 1.6, s.y, s.z + Math.cos(s.yaw) * out * 1.6, s.scale * (1 + out * 0.12));
      else {
        // In a stack the sheet that is asked for comes to the front of it.
        const front = this.built.sheets[this.built.firstSheet[s.node] + this.graph.nodes[s.node].files.length - 1];
        const z = front === s ? 0.25 : front.z + 0.9 - s.z;
        const up = 1 + this.open[s.node] * 0.8;
        // Held out to the front, a stack is closer together.
        const by = this.front.has(s.node) ? 0.62 : 1;
        this.sheets.set(i, 0, lerp(s.x, front.x, out) * by, lerp(s.y * up, front.y * up, out) * by, s.z + z * out, s.scale);
      }
      this.sheets.set(i, 1, s.yaw, s.node, out, longOf(s.long));
    });
    this.graph.links.forEach(([a, b, files], i) => {
      const mine = focus >= 0 ? ((a === focus || b === focus) && near!.has(a) && near!.has(b) ? 1 : 0) : path?.has(a) && path.has(b) ? 1 : 0;
      // While the whole is looked at every import can be seen: it is what makes this a graph.
      const calmly = this.whole && this.hover < 0 && this.chosen < 0;
      const on = calmly ? Math.max(mine, 0.55) : mine;
      const off = Math.max(this.dim[a], this.dim[b]) > 0.6 ? 1 : this.chosen >= 0 && !on ? 1 : focus >= 0 && !on ? 0.72 : 0;
      this.linkLight[i] += (on - this.linkLight[i]) * quick;
      this.linkDim[i] += (off - this.linkDim[i]) * quick;
      const pa = this.sim.pos[a];
      const pb = this.sim.pos[b];
      // Strings run left to right on the screen, whichever way the import goes.
      const left = dot(sub(pb, pa), this.right) < 0 ? 1 : 0;
      this.links.set(i, 0, a, b, left, Math.min(4, Math.sqrt(files)));
      this.links.set(i, 1, this.linkLight[i], this.linkDim[i], (((i * 37) % 11) / 11) * 0.16 - 0.05, clamp((clock - this.graph.nodes[b].level) / Math.max(1, this.graph.nodes[a].level - this.graph.nodes[b].level), 0, 1));
    });
    if (this.screen) this.window(dt, clock, quick);
    this.placeNames(dt, near, focus);
  }

  // ---- the window -----------------------------------------------------------------------
  /** The app's own window. It hangs in the graph, turned to the eye, and falls with everything else. */
  screen: Place | null = null;
  private pics: [WebGLTexture | null, WebGLTexture | null] = [null, null];
  private about: WindowPicture | null = null;
  /** 0 is not there, 1 is the sharp picture; between them it is made of characters. */
  private shown = 0;
  private glow = 0;
  /** Seconds since the program in it was run. */
  private boot = 99;
  private said: number[] | null = null;
  private saying = false;
  /** Seconds of falling; 0 is hanging. */
  private fall = 0;
  screenLit = false;

  /** Asked before every picture: what the page holds in front of the graph now. */
  held: (() => Held | null) | null = null;
  /** The window has the word: what is in front of the graph steps back. */
  aside = false;
  /** While nobody has the graph in hand, one package is shown with what it uses. */
  lead: { node: number; uses: Set<number> } | null = null;
  /** The whole is being looked at: its parts have their names, and packages only when they are lit. */
  whole = false;
  /** Seconds since a package was put somewhere else: it comes up there. */
  private since: number[] = [];
  /** Packages that are held out to the front. */
  readonly front = new Set<number>();

  /** The point in space that is seen in the middle of a box, as far away as `depth`, and its scale there. */
  private place(box: Box, depth: number): { at: Vec3; unit: number } {
    const back = normal(sub(this.eye, this.now.at));
    const at = this.under(box.x + box.w / 2, box.y + box.h / 2, [0, 1, 2].map((k) => this.eye[k] - back[k] * depth) as Vec3);
    return { at, unit: (depth / this.focal) * this.ratio };
  }

  /** Lets the packages in front go back to their places. */
  /** Whether the window is there, whole. */
  get windowThere(): boolean {
    return this.shown >= 1;
  }

  release(): void {
    for (const i of this.front) this.back(i);
    this.front.clear();
  }

  /** To its own place: the chosen one flies there with the eye, the others are simply there again. */
  private back(i: number): void {
    this.sim.home[i] = [...this.graph.nodes[i].at];
    if (i === this.chosen || this.sim.gravity) return;
    this.sim.pos[i] = [...this.graph.nodes[i].at];
    this.since[i] = 0;
  }

  private hold(): void {
    if (this.chosen >= 0) return this.release();
    const now = this.sim.gravity ? null : (this.held?.() ?? null);
    if (this.screen && now?.window) {
      const { at, unit } = this.place(now.window, this.now.far * 0.5);
      this.screen = { at, w: now.window.w * unit, h: now.window.h * unit };
    }
    const first = !this.front.size && this.arrive < 0.3;
    for (const i of [...this.front]) {
      if (now?.front.some((f) => f.node === i)) continue;
      this.back(i);
      this.front.delete(i);
    }
    for (const { node, box } of now?.front ?? []) {
      // As near as makes a sheet of it as wide as the box.
      const { at } = this.place(box, (SHEET_W * this.focal) / this.ratio / box.w);
      this.sim.home[node] = at;
      if (first || (!this.front.has(node) && this.sim.held !== node)) {
        this.sim.pos[node] = [...at];
        if (!first) this.since[node] = 0;
      }
      this.front.add(node);
    }
  }

  /** What the machine of this page has printed on its serial port so far. The terminal shows that from now on. */
  print(text: string, running: boolean): void {
    this.said = [...text.replace(/[\r\n]/g, '')].slice(0, 24).map(glyph);
    this.saying = running;
  }

  private window(dt: number, clock: number, quick: number): void {
    const s = this.screen!;
    const n = this.graph.nodes.length;
    const want = this.chosen < 0 && !this.lit && !this.found && this.arrive > 0.8 && this.about ? 1 : 0;
    this.shown = clamp(this.shown + Math.sign(want - this.shown) * Math.min(Math.abs(want - this.shown), this.still ? 1 : dt / 1.1), 0, 1);
    // Once the last package is built the program is linked, and runs.
    const since = clock - Math.max(...this.graph.nodes.map((x) => x.level)) - 1.2;
    this.boot = this.said ? (this.saying ? 50 : 99) : clock > -5 && since > 0 ? since / 1.55 : 99;
    this.glow += ((this.screenLit ? 1 : 0.5 * Math.exp(-((since - 0.2) ** 2) * 1.6)) - this.glow) * quick;
    this.fall = this.sim.gravity ? Math.min(6, this.fall + (this.still ? 6 : dt)) : Math.max(0, this.still ? 0 : Math.min(this.fall, 1.2) - dt);
    this.nodes.set(n, 0, ...this.placed().at, 0);
    this.nodes.set(n, 1, 0, 0, 0, 1);
    this.nodes.set(n, 2, 0, 0, 0, this.shown);
    const a = this.sim.pos[this.main];
    this.links.set(this.graph.links.length, 0, this.main, n, dot(sub(s.at, a), this.right) < 0 ? 1 : 0, 2);
    this.links.set(this.graph.links.length, 1, 0.55 + this.glow * 0.45, 1 - this.shown, 0.04, 0);
  }

  /** Where it is now: hanging, falling, or leaning back on the floor in front of the heap. */
  private placed(): Place & { turn: Quat } {
    const s = this.screen!;
    const sway = this.still ? 0 : 1;
    // It faces the eye, so that it can be read.
    const free = quatYawPitch(this.now.yaw + Math.sin(this.time * 0.4) * 0.004 * sway, -this.now.pitch);
    if (!this.fall) return { ...s, turn: free };
    // It was hung for one distance of the camera; the heap is seen from another.
    const k = Math.min(1, 33 / s.w);
    const [side, near] = [1, 24];
    const lie: Vec3 = [side * Math.cos(this.now.yaw) + near * Math.sin(this.now.yaw), FLOOR + s.h * 0.48 * k, near * Math.cos(this.now.yaw) - side * Math.sin(this.now.yaw)];
    if (!this.sim.gravity) {
      const e = 1 - (1 - (1 - this.fall / 1.2)) ** 3;
      return { w: s.w * lerp(k, 1, e), h: s.h * lerp(k, 1, e), at: [0, 1, 2].map((j) => lerp(lie[j], s.at[j], e)) as Vec3, turn: free };
    }
    const down = Math.sqrt((2 * Math.max(1, s.at[1] - lie[1])) / 46);
    const e = Math.min(1, this.fall / down);
    const after = Math.max(0, this.fall - down);
    const y = after ? lie[1] + Math.abs(Math.sin(after * 7)) * 3.2 * Math.exp(-after * 3.4) : s.at[1] - 23 * this.fall ** 2;
    const lean = -0.24 * (1 - Math.exp(-after * 3));
    return { w: s.w * lerp(1, k, e), h: s.h * lerp(1, k, e), at: [lerp(s.at[0], lie[0], e * e * (3 - 2 * e)), y, lerp(s.at[2], lie[2], e * e * (3 - 2 * e))], turn: quatYawPitch(this.now.yaw + 0.05, lean) };
  }

  /** Gives the window its picture in one of the designs. */
  picture(which: 0 | 1, img: TexImageSource, about: WindowPicture): void {
    const { gl } = this;
    this.about = about;
    if (this.pics[which]) gl.deleteTexture(this.pics[which]);
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE5 + which);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    this.pics[which] = t;
  }

  /** Whether a point of the canvas is on the window. */
  onScreen(x: number, y: number): boolean {
    if (!this.screen || this.shown < 0.9) return false;
    const c = this.project(this.placed().at);
    return c.z > 1 && Math.abs(x - c.x) < (this.screen.w / 2) * c.px && Math.abs(y - c.y) < (this.screen.h / 2) * c.px;
  }

  private look(): void {
    const { yaw, pitch, far, at, shift } = this.now;
    this.eye = [at[0] + Math.sin(yaw) * Math.cos(pitch) * far, at[1] + Math.sin(pitch) * far, at[2] + Math.cos(yaw) * Math.cos(pitch) * far];
    const v = lookAt(this.eye, at);
    this.right = v.right;
    this.up = v.up;
    this.focal = this.focalFor(this.w, this.h);
    this.camera = multiply(perspective(2 * Math.atan(this.h / 2 / this.focal), this.w / this.h, 0.5, 600, shift[0], shift[1]), v.view);
  }

  private focalFor(w: number, h: number): number {
    const aspect = w / h;
    // On a tall screen the view is as wide as it would be on a square one.
    const fov = aspect < 1 ? 2 * Math.atan(Math.tan(FOV / 2) / Math.max(aspect, 0.55)) : FOV;
    return h / 2 / Math.tan(fov / 2);
  }

  /** Stacks turn towards the visitor, never quite all the way; drums turn slowly by themselves. */
  private facing(i: number): Quat {
    const n = this.graph.nodes[i];
    const p = this.sim.pos[i];
    const d = sub(this.eye, p);
    if (n.files.length > 8) return quatYawPitch(this.time * (n.files.length > 60 ? 0.035 : 0.06) + i + (i === this.chosen ? 0 : 0), 0);
    const close = i === this.chosen ? 1 : this.front.has(i) ? 0.95 : 0.8;
    const yaw = Math.atan2(d[0], d[2]) + (1 - close) * Math.sin(i * 2.4) * 2.2 + Math.sin(this.time * 0.35 + i * 1.7) * 0.05;
    const pitch = -Math.atan2(d[1], Math.hypot(d[0], d[2])) * 0.75 * close;
    const q = quatYawPitch(yaw, pitch);
    // A package that is pulled leans into the pull.
    const v = this.sim.vel[i];
    const lean = clamp(dot(v, this.right) * -0.012, -0.5, 0.5);
    return quatMul([this.eye[0] * 0, 0, Math.sin(lean / 2), Math.cos(lean / 2)], q);
  }

  /** Decides which names can be read without covering each other; important ones first. */
  private placeNames(dt: number, near: Set<number> | null, focus: number): void {
    const taken: [x0: number, y0: number, x1: number, y1: number][] = [];
    const order = this.graph.nodes.map((n, i) => ({ i, s: this.project(this.sim.pos[i]), n })).filter((o) => o.s.z > 2);
    const weight = (o: (typeof order)[number]) => (o.i === focus ? 1e6 : near?.has(o.i) ? 1e4 : 0) + o.n.r * 30 + Math.sqrt(o.n.lines) * 2 - o.s.z * 3;
    order.sort((a, b) => weight(b) - weight(a));
    const goal = this.graph.nodes.map(() => 0);
    // While one way through the graph is lit, everything beside it keeps quiet.
    const path = focus < 0 && !this.lit && !this.found && !this.sim.gravity ? this.path : null;
    const [W, H] = [this.w / this.ratio, this.h / this.ratio];
    type Box = [x0: number, y0: number, x1: number, y1: number];
    const meet = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    // The room each package takes on the screen.
    const rooms = new Map(order.map((o) => {
      const many = o.n.files.length > 8;
      const [w, h] = many ? [o.n.r * 0.8, o.n.r * 0.85] : [3.6 + 0.31 * (o.n.files.length - 1), 3.2 + 0.31 * (o.n.files.length - 1)];
      return [o.i, [o.s.x - w * o.s.px, o.s.y - h * o.s.px, o.s.x + w * o.s.px, o.s.y + h * o.s.px] as Box];
    }));
    let window: Box | null = null;
    if (this.screen && this.shown > 0.3) {
      const place = this.placed();
      const c = this.project(place.at);
      window = [c.x - (place.w / 2) * c.px, c.y - (place.h / 2) * c.px, c.x + (place.w / 2) * c.px, c.y + (place.h / 2) * c.px];
    }
    for (const o of order) {
      const front = this.front.has(o.i);
      const big = o.n.files.length > 8;
      const lines = Math.sqrt(o.n.lines);
      const size = clamp((big ? 2.8 : 2.1) * o.s.px, o.i === focus ? 18 : 13, o.i === focus ? 34 : front ? 22 : 28) + (lines > 60 ? 4 : 0);
      const above = big ? o.n.r * 0.82 : front ? 3.45 + o.n.files.length * 0.2 : 3.45 + (o.n.files.length - 1) * 0.31;
      const w = o.n.name.length * size * 0.465;
      const boxAt = (top: number): Box => [o.s.x - w / 2 - 6, o.s.y - top * o.s.px - size, o.s.x + w / 2 + 6, o.s.y - top * o.s.px + 3];
      this.names.set(o.i, 0, this.nameAt[o.i] ?? above, size * this.ratio, this.nameAlpha[o.i], o.i === focus ? 1 : 0);
      if (path && !path.has(o.i)) continue;
      if (this.few && !this.path?.has(o.i)) continue;
      if (this.sim.gravity && lines < 30 && o.n.r < 8) continue;
      if (this.dim[o.i] > 0.8 || this.fade[o.i] < 0.6) continue;
      if (near && !near.has(o.i)) continue;
      if (this.whole && !near) continue;
      // Beside the words of a part, only its own packages are spoken of.
      if (!near && this.lit && o.n.group !== this.lit) continue;
      // The panel beside an opened package has its name.
      if (o.i === this.chosen) continue;
      const must = o.i === focus || front || big;
      // A package that another one hides has no name either.
      if (!must && order.some((q) => q.s.z < o.s.z && q.i !== o.i && meet([o.s.x - 2, o.s.y - 2, o.s.x + 2, o.s.y + 2], rooms.get(q.i)!))) continue;
      const free = (box: Box): boolean => {
        // A name is whole or not there: not cut by an edge, not under the page's own words.
        if (o.i !== focus && (box[0] < 2 || box[1] < 2 || box[2] > W - 2 || box[3] > H - 2)) return false;
        if (this.quiet.some((q) => meet(box, q)) || (window && meet(box, window))) return false;
        if (taken.some((t) => meet(box, t))) return false;
        if (o.i === focus) return true;
        // Not on what is held in front, or opened.
        for (const i of this.front) if (i !== o.i && rooms.has(i) && meet(box, rooms.get(i)!)) return false;
        if (this.chosen >= 0) {
          const c = this.project(this.sim.pos[this.chosen]);
          if (meet(box, [c.x - SHEET_W * 0.72 * c.px, c.y - SHEET_H * 0.8 * c.px, c.x + SHEET_W * 0.72 * c.px, c.y + SHEET_H * 0.8 * c.px])) return false;
        }
        // It may lie over what is further away, never over what is nearer.
        return big || front || !order.some((q) => q.i !== o.i && q.s.z < o.s.z && meet(box, rooms.get(q.i)!));
      };
      const higher = above + (size * 1.15) / o.s.px;
      const top = free(boxAt(above)) ? above : near && free(boxAt(higher)) ? higher : o.i === focus || (near && !taken.some((t) => meet(boxAt(above), t))) ? above : null;
      if (top === null) continue;
      this.nameAt[o.i] = top;
      taken.push(boxAt(top));
      goal[o.i] = o.i === focus ? 1 : near ? (near.has(o.i) ? 1 : 0) : clamp(1.25 - o.s.z / 300, 0.82, 1);
    }
    const e = ease(dt, 8);
    this.nameAlpha = this.nameAlpha.map((a, i) => a + (goal[i] - a) * e);
  }

  draw(): void {
    const { gl } = this;
    const t = this.mix;
    const look = {} as Look;
    for (const k of ['back', 'pane', 'line', 'text', 'faint', 'strong', 'accent'] as const) look[k] = mix3(this.looks[0][k], this.looks[1][k], t);
    look.groups = this.looks[0].groups.map((g, i) => mix3(g, this.looks[1].groups[i], t));
    const groups = new Float32Array(look.groups.flat());
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(...look.back, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.nodes.upload(0);
    this.sheets.upload(1);
    this.links.upload(2);
    this.names.upload(3);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas);

    const fogFrom = this.now.far * 0.7 + 10;
    const use = (p: Program) => {
      gl.useProgram(p.program);
      gl.uniformMatrix4fv(p.u('uCamera'), false, this.camera);
      gl.uniform3fv(p.u('uEye'), this.eye);
      gl.uniform1f(p.u('uFocal'), this.focal);
      gl.uniform2f(p.u('uView'), this.w, this.h);
      gl.uniform1f(p.u('uTime'), this.time % 1000);
      gl.uniform1f(p.u('uMix'), t);
      gl.uniform2f(p.u('uFog'), fogFrom, 0.0078);
      gl.uniform1i(p.u('uNodes'), 0);
      gl.uniform1i(p.u('uSheets'), 1);
      gl.uniform1i(p.u('uLinks'), 2);
      gl.uniform1i(p.u('uNames'), 3);
      gl.uniform1i(p.u('uAtlas'), 4);
      gl.uniform3fv(p.u('uBack'), look.back);
      gl.uniform3fv(p.u('uPane'), look.pane);
      gl.uniform3fv(p.u('uLine'), look.line);
      gl.uniform3fv(p.u('uText'), look.text);
      gl.uniform3fv(p.u('uFaint'), look.faint);
      gl.uniform3fv(p.u('uStrong'), look.strong);
      gl.uniform3fv(p.u('uAccent'), look.accent);
      gl.uniform3fv(p.u('uGroups'), groups);
      gl.uniform1iv(p.u('uGroupOf'), this.groupOf);
      gl.uniform1f(p.u('uSoft'), -0.35);
    };

    // Sheets are solid, so order does not matter: the depth buffer sorts them.
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1, 2);
    use(this.prog.pane);
    gl.bindVertexArray(this.vao.none);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.built.sheets.length);
    gl.disable(gl.POLYGON_OFFSET_FILL);

    gl.depthMask(false);
    use(this.prog.dust);
    gl.bindVertexArray(this.vao.none);
    gl.uniform1f(this.prog.dust.u('uFloor'), FLOOR);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 72 * 72);

    use(this.prog.link);
    gl.uniform1f(this.prog.link.u('uFlow'), 2.2);
    gl.bindVertexArray(this.vao.link);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.linkCount);

    // Characters, package by package: only as many as its size on the screen can show.
    use(this.prog.char);
    gl.bindVertexArray(this.vao.char);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.charBuffer);
    this.drawn = 0;
    this.graph.nodes.forEach((n, i) => {
      if (this.fade[i] <= 0) return;
      const s = this.project(this.sim.pos[i]);
      if (s.z < -n.r || s.x < -n.r * s.px * 1.4 || s.y < -n.r * s.px * 1.4 || s.x * this.ratio > this.w + n.r * s.px * 1.4 * this.ratio || s.y * this.ratio > this.h + n.r * s.px * 1.4 * this.ratio) return;
      const scale = this.built.sheets[this.built.firstSheet[i]].scale;
      const px = (CH * scale * this.focal) / Math.max(1, s.z - n.r * 0.6);
      const keep = clamp((px / 3.4) ** 1.5, n.files.length > 60 ? 0.22 : 0.1, 1) * (px < 6 ? this.detail : 1);
      const [from, count] = this.built.range[i];
      const many = Math.ceil(count * keep);
      gl.vertexAttribIPointer(0, 1, gl.UNSIGNED_SHORT, 12, from * 12);
      gl.vertexAttribPointer(1, 1, gl.UNSIGNED_BYTE, true, 12, from * 12 + 2);
      gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, 12, from * 12 + 4);
      gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 12, from * 12 + 8);
      gl.uniform1f(this.prog.char.u('uGrow'), Math.min(2.8, 1.12 / Math.sqrt(keep)));
      gl.uniform1f(this.prog.char.u('uTint'), clamp(0.62 - px * 0.045, 0.1, 0.55));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, many);
      this.drawn += many;
    });

    // The window is in front of the graph, and names are in front of both.
    gl.disable(gl.DEPTH_TEST);
    if (this.screen && this.shown > 0.01) {
      const p = this.prog.screen;
      use(p);
      const [a, b] = [this.pics[0] ?? this.pics[1], this.pics[1] ?? this.pics[0]];
      for (const [k, tex] of [[0, a], [1, b]] as const) {
        gl.activeTexture(gl.TEXTURE5 + k);
        gl.bindTexture(gl.TEXTURE_2D, tex);
      }
      gl.uniform1i(p.u('uPicA'), 5);
      gl.uniform1i(p.u('uPicB'), 6);
      const place = this.placed();
      gl.uniform3fv(p.u('uAt'), place.at);
      gl.uniform2f(p.u('uSize'), place.w, place.h);
      gl.uniform4fv(p.u('uTurn'), place.turn);
      gl.uniform4fv(p.u('uTerm'), this.about!.term);
      gl.uniform3fv(p.u('uRows'), this.about!.rows);
      gl.uniform1f(p.u('uBoot'), this.boot);
      gl.uniform1i(p.u('uSays'), this.said?.length ?? -1);
      if (this.said?.length) gl.uniform1iv(p.u('uSay'), this.said);
      gl.uniform1f(p.u('uShow'), this.shown);
      gl.uniform1f(p.u('uLight'), this.glow);
      gl.bindVertexArray(this.vao.none);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    use(this.prog.name);
    gl.bindVertexArray(this.vao.name);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nameCount);
    gl.bindVertexArray(null);
  }

  destroy(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
