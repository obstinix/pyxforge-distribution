// The little WebGL2 and matrix code the site needs. Matrices are column-major Float32Array(16).
export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];

export interface Program {
  program: WebGLProgram;
  /** Uniform locations by name, looked up once. */
  u: (name: string) => WebGLUniformLocation | null;
}

/**
 * Compiles programs side by side. Asking how a program is doing waits for it, so where the browser can
 * say without waiting, the page goes on meanwhile. What a vertex shader works out can be kept in a buffer
 * instead of being drawn: `keep` names it.
 */
export async function programs(gl: WebGL2RenderingContext, sources: [vertex: string, fragment: string, keep?: string[]][]): Promise<Program[]> {
  const started: { p: WebGLProgram; shaders: WebGLShader[] }[] = [];
  for (const [vertex, fragment, keep] of sources) {
    const p = gl.createProgram()!;
    const shaders = ([[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const).map(([type, src]) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp int;\n${src}`);
      gl.compileShader(s);
      gl.attachShader(p, s);
      return s;
    });
    if (keep) gl.transformFeedbackVaryings(p, keep, gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(p);
    started.push({ p, shaders });
    await new Promise((r) => setTimeout(r));
  }
  const ext = gl.getExtension('KHR_parallel_shader_compile');
  if (ext) while (!started.every(({ p }) => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 12));
  const done: Program[] = [];
  for (const { p, shaders } of started) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`shader: ${shaders.map((s) => gl.getShaderInfoLog(s)).join(' ')} ${gl.getProgramInfoLog(p)}`);
    done.push(wrap(gl, p));
    await new Promise((r) => setTimeout(r));
  }
  return done;
}

function wrap(gl: WebGL2RenderingContext, p: WebGLProgram): Program {
  const known = new Map<string, WebGLUniformLocation | null>();
  return {
    program: p,
    u(name) {
      if (!known.has(name)) known.set(name, gl.getUniformLocation(p, name));
      return known.get(name)!;
    },
  };
}

/** A float texture used as a table: one texel per item, one row per property. */
export class Table {
  readonly texture: WebGLTexture;
  readonly data: Float32Array;
  constructor(private gl: WebGL2RenderingContext, readonly items: number, readonly rows: number) {
    this.data = new Float32Array(items * rows * 4);
    this.texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, items, rows);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
  }
  set(item: number, row: number, x: number, y: number, z: number, w: number): void {
    const i = (row * this.items + item) * 4;
    this.data[i] = x;
    this.data[i + 1] = y;
    this.data[i + 2] = z;
    this.data[i + 3] = w;
  }
  upload(unit: number): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.items, this.rows, gl.RGBA, gl.FLOAT, this.data);
  }
}

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
export const normal = (a: Vec3): Vec3 => {
  const l = length(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** How far to move towards a goal in dt seconds at a given speed, the same at any frame rate. */
export const ease = (dt: number, speed: number): number => 1 - Math.exp(-dt * speed);

export function perspective(fov: number, aspect: number, near: number, far: number, shiftX = 0, shiftY = 0): Float32Array<ArrayBuffer> {
  const f = 1 / Math.tan(fov / 2);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[8] = shiftX; // moves the picture's centre without turning the camera
  m[9] = shiftY;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
}

export function lookAt(eye: Vec3, target: Vec3): { view: Float32Array<ArrayBuffer>; right: Vec3; up: Vec3; back: Vec3 } {
  const back = normal(sub(eye, target));
  const right = normal(cross([0, 1, 0], back));
  const up = cross(back, right);
  const view = new Float32Array([right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, -dot(right, eye), -dot(up, eye), -dot(back, eye), 1]);
  return { view, right, up, back };
}

export function multiply(a: Float32Array, b: Float32Array): Float32Array<ArrayBuffer> {
  const m = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) m[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return m;
}

export const quatYawPitch = (yaw: number, pitch: number): Quat => {
  const [sy, cy, sp, cp] = [Math.sin(yaw / 2), Math.cos(yaw / 2), Math.sin(pitch / 2), Math.cos(pitch / 2)];
  return [cy * sp, sy * cp, -sy * sp, cy * cp];
};
export const quatMul = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const quatNorm = (q: Quat): Quat => {
  const l = Math.hypot(...q) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
};
/** Part of the way from a to b, the short way round. */
export const quatTo = (a: Quat, b: Quat, t: number): Quat => {
  const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  return quatNorm([lerp(a[0], b[0] * s, t), lerp(a[1], b[1] * s, t), lerp(a[2], b[2] * s, t), lerp(a[3], b[3] * s, t)]);
};
export const hex = (c: string): Vec3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as Vec3;
