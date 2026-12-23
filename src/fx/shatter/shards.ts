// Draws the broken page: every shard is a slab of rock with the page printed on its face and the
// four beds showing on its broken edges. Plain WebGL2, so any page can use it without three.js.
// Motion is a closed formula of time, which is why the same shards can also fly back together.
import type { Fracture, Pt } from '../fracture';
import { rng } from '../fracture';

const VERT = `#version 300 es
in vec3 aPos; in vec3 aNormal; in float aKind;
uniform vec2 uView; uniform vec3 uAt; uniform vec3 uMove; uniform mat3 uRot; uniform float uDist; uniform float uShadow;
out vec2 vUv; out vec3 vN; out float vKind; out float vDepth; out vec3 vP;
void main() {
  vec3 p = uRot * (aPos - uAt) + uAt + uMove;
  if (uShadow > 0.5) { p.xy += vec2(.35, .55) * (p.z + 10.) ; p.z = -1.; }
  vP = p; vN = uRot * aNormal; vKind = aKind; vDepth = -aPos.z; vUv = aPos.xy / uView;
  // Pixels at z = 0 land exactly where the page has them.
  float w = (uDist - p.z) / uDist;
  vec2 c = (p.xy / uView * 2. - 1.) * vec2(1., -1.);
  gl_Position = vec4(c, (-p.z / uDist) * .5 * w, w);
}`;
const FRAG = `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vN; in float vKind; in float vDepth; in vec3 vP;
uniform sampler2D uTex; uniform vec3 uBeds[4]; uniform float uThick; uniform float uShadow; uniform float uFade; uniform float uCrystal;
out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
void main() {
  if (uShadow > 0.5) { o = vec4(0., 0., 0., .2 * uFade); return; }
  vec3 n = normalize(vN);
  vec3 L = normalize(vec3(-.45, -.62, .64));
  float d = dot(n, L);
  vec3 c;
  if (vKind < .5) {
    c = texture(uTex, vUv).rgb;
    float rest = L.z;                      // light on a slab that has not moved: no change
    float k = clamp(d, 0., 1.) / rest;
    c *= mix(.5, 1., clamp(k, 0., 1.)) + max(k - 1., 0.) * .1;
    vec3 r = reflect(-L, n);
    c += pow(max(r.z, 0.), 40.) * (1. - smoothstep(.995, 1., n.z)) * .22;
  } else {
    float t = clamp(vDepth / uThick, 0., .999) * 4.;
    vec3 bed = uBeds[int(t)];
    float grain = hash(floor(vP.xy / 2.5) + floor(vDepth / 2.5));
    c = bed * (.5 + .6 * clamp(d * .5 + .5, 0., 1.)) * (.86 + .2 * grain);
    c *= mix(1., .8, step(.86, fract(t)));
    if (vKind < 1.5) c = mix(c, vec3(1.), (1. - smoothstep(0., 1.6, vDepth)) * .55); // lit rim
    if (vKind > 1.5) c *= .55;
  }
  o = vec4(c * uFade, uFade);
}`;

interface Body {
  first: number;
  count: number;
  at: readonly [number, number, number];
  delay: number;
  v: readonly [number, number, number];
  axis: readonly [number, number, number];
  spin: number;
}

export interface Shards {
  /** Draws the state at a time in seconds; 0 is the whole page. */
  draw(t: number): void;
  duration: number;
  canvas: HTMLCanvasElement;
  destroy(): void;
}

function rotation([x, y, z]: readonly [number, number, number], a: number): Float32Array {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const k = 1 - c;
  return new Float32Array([c + x * x * k, y * x * k + z * s, z * x * k - y * s, x * y * k - z * s, c + y * y * k, z * y * k + x * s, x * z * k + y * s, y * z * k - x * s, c + z * z * k]);
}

export function createShards(f: Fracture, page: HTMLCanvasElement, impact: Pt, beds: readonly string[], seed: number): Shards {
  const canvas = document.createElement('canvas');
  canvas.width = page.width;
  canvas.height = page.height;
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) throw new Error('no WebGL2');

  const thick = Math.max(16, Math.min(30, f.w / 46));
  const rand = rng(seed);
  const data: number[] = [];
  const reach = Math.hypot(f.w, f.h);
  const bodies: Body[] = f.shards.map(({ outline, center }) => {
    const first = data.length / 7;
    const put = (p: Pt, z: number, nx: number, ny: number, nz: number, kind: number) => data.push(p[0], p[1], z, nx, ny, nz, kind);
    let area = 0;
    outline.forEach((p, i) => {
      const q = outline[(i + 1) % outline.length];
      area += p[0] * q[1] - q[0] * p[1];
      put(center, 0, 0, 0, 1, 0);
      put(p, 0, 0, 0, 1, 0);
      put(q, 0, 0, 0, 1, 0);
      put(center, -thick, 0, 0, -1, 2);
      put(p, -thick, 0, 0, -1, 2);
      put(q, -thick, 0, 0, -1, 2);
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const nx = (q[1] - p[1]) / l;
      const ny = -(q[0] - p[0]) / l;
      put(p, 0, nx, ny, 0, 1);
      put(q, 0, nx, ny, 0, 1);
      put(q, -thick, nx, ny, 0, 1);
      put(p, 0, nx, ny, 0, 1);
      put(q, -thick, nx, ny, 0, 1);
      put(p, -thick, nx, ny, 0, 1);
    });
    const dx = center[0] - impact[0];
    const dy = center[1] - impact[1];
    const d = Math.hypot(dx, dy) || 1;
    const near = Math.exp(-d / (reach * 0.16));
    const size = Math.sqrt(Math.abs(area) / 2);
    const light = Math.min(1, 90 / size); // small pieces fly and spin more
    const out = reach * (0.04 + 0.34 * near * (0.6 + rand() * 0.8));
    // Shards turn away from the blow: the axis lies across the direction to the impact.
    const wob = (rand() - 0.5) * 0.9;
    const ax: [number, number, number] = [-dy / d + wob, dx / d + (rand() - 0.5) * 0.9, (rand() - 0.5) * 0.7];
    const al = Math.hypot(...ax);
    return {
      first,
      count: data.length / 7 - first,
      at: [center[0], center[1], -thick / 2] as const,
      delay: 0.05 + (d / reach) * 0.62 + rand() * 0.16,
      v: [(dx / d) * out + (rand() - 0.5) * 40, (dy / d) * out * 0.6 - reach * (0.05 + near * 0.2) * rand(), reach * (0.05 + 0.42 * near * rand() + 0.12 * rand())] as const,
      axis: [ax[0] / al, ax[1] / al, ax[2] / al] as const,
      spin: (0.7 + rand() * 1.5) * (0.6 + 1.6 * light) * (rand() < 0.5 ? -1 : 1),
    };
  });

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link');
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  [['aPos', 3, 0], ['aNormal', 3, 12], ['aKind', 1, 24]].forEach(([name, size, off]) => {
    const l = gl.getAttribLocation(prog, name as string);
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, size as number, gl.FLOAT, false, 28, off as number);
  });
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const uAt = u('uAt');
  const uMove = u('uMove');
  const uRot = u('uRot');
  const uShadow = u('uShadow');
  const uFade = u('uFade');
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, page);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform2f(u('uView'), f.w, f.h);
  gl.uniform1f(u('uDist'), Math.max(f.w, f.h) * 1.25);
  gl.uniform1f(u('uThick'), thick);
  gl.uniform3fv(u('uBeds'), beds.flatMap((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255)));
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.BLEND);

  const g = f.h * 2.7;
  return {
    canvas,
    duration: 2.3,
    draw(time) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const state = bodies.map((b) => {
        const t = Math.max(0, time - b.delay);
        const crack = Math.min(1, Math.max(0, time) / 0.18); // the first jolt loosens every joint
        const e = t * t * (3 - 2 * Math.min(1, t)) * 0.5 + t * 0.5; // starts to turn slowly
        return {
          b,
          move: [b.v[0] * t, b.v[1] * t + (g * t * t) / 2, b.v[2] * t - crack * 1.5] as const,
          rot: rotation(b.axis, b.spin * e + crack * 0.012 * Math.sign(b.spin)),
          lift: Math.min(1, t * 5),
        };
      });
      const pass = (shadow: boolean) => {
        gl.uniform1f(uShadow, shadow ? 1 : 0);
        for (const s of state) {
          if (shadow && s.lift === 0) continue;
          gl.uniform1f(uFade, shadow ? s.lift : 1);
          gl.uniform3f(uAt, ...s.b.at);
          gl.uniform3f(uMove, ...s.move);
          gl.uniformMatrix3fv(uRot, false, s.rot);
          gl.drawArrays(gl.TRIANGLES, s.b.first, s.b.count);
        }
      };
      gl.disable(gl.DEPTH_TEST);
      pass(true);
      gl.enable(gl.DEPTH_TEST);
      pass(false);
    },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
      page.width = page.height = 0;
    },
  };
}
