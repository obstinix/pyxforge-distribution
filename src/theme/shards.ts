// Draws the broken page: every piece is a sheet of glass with the page printed on its face. As it falls
// the page on it turns into characters, which let go of each other until nothing is left.
import { atlas, ATLAS_GLSL, glyph } from '../gl/atlas';
import { programs } from '../gl/gl';
import type { Theme } from '../ui/env';
import { CHARS } from './cracks';
import { rng, type Fracture, type Pt } from './fracture';

const VERT = `
layout(location = 0) in vec3 aPos; layout(location = 1) in vec3 aNormal; layout(location = 2) in float aKind;
uniform vec2 uView; uniform vec3 uAt; uniform vec3 uMove; uniform mat3 uRot; uniform float uDist; uniform float uShadow;
out vec2 vPx; out vec3 vN; out float vKind; out float vDepth;
void main() {
  vec3 p = uRot * (aPos - uAt) + uAt + uMove;
  if (uShadow > 0.5) { p.xy += vec2(.3, .5) * (p.z + 14.); p.z = -1.; }
  vN = uRot * aNormal; vKind = aKind; vDepth = -aPos.z; vPx = aPos.xy;
  // Pixels at z = 0 land exactly where the page has them.
  float w = (uDist - p.z) / uDist;
  vec2 c = (p.xy / uView * 2. - 1.) * vec2(1., -1.);
  gl_Position = vec4(c, (-p.z / uDist) * .5 * w, w);
}`;
const FRAG = `
in vec2 vPx; in vec3 vN; in float vKind; in float vDepth;
uniform sampler2D uTex; uniform mediump sampler2DArray uAtlas; uniform vec2 uView; uniform float uThick; uniform float uShadow; uniform float uFade;
uniform float uGone; uniform float uFace; uniform int uChars[32]; uniform vec3 uAccent; uniform float uTime;
out vec4 o;
${ATLAS_GLSL}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
void main() {
  if (uShadow > 0.5) { o = vec4(0., 0., 0., .3 * uFade * (1. - uGone)); return; }
  vec3 n = normalize(vN), L = normalize(vec3(-.45, -.62, .64));
  float d = dot(n, L);
  if (vKind > .5) {
    // Glass is light at its edges.
    vec3 c = mix(vec3(.55, .62, .66), vec3(1.), pow(clamp(d * .5 + .5, 0., 1.), 2.)) * (vKind > 1.5 ? .1 : .85);
    float a = (vKind > 1.5 ? .82 : .9) * (1. - smoothstep(0., .35, uGone));
    if (a < .04) discard;
    o = vec4(c * a, a);
    return;
  }
  vec2 size = vec2(8., 14.), cell = floor(vPx / size), in_ = fract(vPx / size);
  float r = hash(cell);
  vec3 page = texture(uTex, vPx / uView).rgb;
  float k = clamp(d, 0., 1.) / L.z;
  page *= mix(.8, 1., clamp(k, 0., 1.)) + max(k - 1., 0.) * .25;
  // The eye is near, so each point of a piece sees the lamp a little differently: a glint and a thin
  // band of light run over it as it turns, and never fill it.
  vec2 e = (vPx - uView * .5) / uView.y;
  vec3 ref = reflect(-L, normalize(n + vec3(e * .5, 0.)));
  float band = smoothstep(.022, 0., abs(dot(e, normalize(vec2(.8, .6))) - 1.6 * n.x - n.y));
  page += (pow(max(ref.z, 0.), 90.) * .22 + band * .3) * (1. - smoothstep(.995, 1., abs(n.z)));
  if (uGone <= 0.) { o = vec4(page, 1.); return; }
  // Cell by cell the page becomes the characters it is written in, and they go out one by one.
  float t = uGone * 1.9 - r * .5;
  vec3 mean = textureLod(uTex, (cell + .5) * size / uView, 3.4).rgb;
  float lum = max(mean.r, max(mean.g, mean.b));
  int g = uChars[int(hash(cell + floor(uTime * 9. + r * 5.) * step(r, .3)) * 31.9)];
  float ink = texture(uAtlas, vec3(atlasUv(g, in_), uFace), -.5).r;
  vec3 lit = mix(vec3(.75, .72, .68) * (.35 + lum * 1.6), uAccent, step(.93, r)) + mean * .8;
  float glassy = 1. - smoothstep(.1, .5, t);
  float left = 1. - smoothstep(.75, 1.35, t);
  vec3 c = mix(lit * ink, page, glassy);
  float a = mix(ink * left, 1., glassy);
  if (a < .04) discard;
  o = vec4(c * mix(left, 1., glassy), a) * uFade;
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

export async function createShards(f: Fracture, page: HTMLCanvasElement, impact: Pt, theme: Theme, accent: readonly number[], seed: number): Promise<Shards> {
  const canvas = document.createElement('canvas');
  canvas.width = page.width;
  canvas.height = page.height;
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true });
  if (!gl) throw new Error('no WebGL2');

  const thick = 7;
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
      for (const [z, nz, kind] of [[0, 1, 0], [-thick, -1, 2]] as const) {
        put(center, z, 0, 0, nz, kind);
        put(p, z, 0, 0, nz, kind);
        put(q, z, 0, 0, nz, kind);
      }
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const nx = (q[1] - p[1]) / l;
      const ny = -(q[0] - p[0]) / l;
      for (const [v, z] of [[p, 0], [q, 0], [q, -thick], [p, 0], [q, -thick], [p, -thick]] as const) put(v, z, nx, ny, 0, 1);
    });
    const dx = center[0] - impact[0];
    const dy = center[1] - impact[1];
    const d = Math.hypot(dx, dy) || 1;
    const near = Math.exp(-d / (reach * 0.16));
    const light = Math.min(1, 90 / Math.sqrt(Math.abs(area) / 2)); // small pieces fly and spin more
    const out = reach * (0.04 + 0.34 * near * (0.6 + rand() * 0.8));
    // Pieces turn away from the blow: the axis lies across the direction to it.
    const ax: [number, number, number] = [-dy / d + (rand() - 0.5) * 0.9, dx / d + (rand() - 0.5) * 0.9, (rand() - 0.5) * 0.7];
    const al = Math.hypot(...ax);
    return {
      first,
      count: data.length / 7 - first,
      at: [center[0], center[1], -thick / 2] as const,
      delay: 0.04 + (d / reach) * 0.55 + rand() * 0.14,
      v: [(dx / d) * out + (rand() - 0.5) * 40, (dy / d) * out * 0.6 - reach * (0.05 + near * 0.2) * rand(), reach * (0.05 + 0.42 * near * rand() + 0.12 * rand())] as const,
      axis: [ax[0] / al, ax[1] / al, ax[2] / al] as const,
      spin: (0.6 + rand() * 1.2) * (0.6 + 1.5 * light) * (rand() < 0.5 ? -1 : 1),
    };
  });

  const [p] = await programs(gl, [[VERT, FRAG]]);
  const chars = await atlas(gl, 600);
  gl.useProgram(p.program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  [[3, 0], [3, 12], [1, 24]].forEach(([size, off], l) => {
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, size, gl.FLOAT, false, 28, off);
  });
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, page);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE4);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, chars);
  gl.uniform1i(p.u('uTex'), 0);
  gl.uniform1i(p.u('uAtlas'), 4);
  gl.uniform2f(p.u('uView'), f.w, f.h);
  gl.uniform1f(p.u('uDist'), Math.max(f.w, f.h) * 1.25);
  gl.uniform1f(p.u('uThick'), thick);
  gl.uniform1f(p.u('uFace'), theme === 'binary' ? 1 : 0);
  gl.uniform1iv(p.u('uChars'), Array.from({ length: 32 }, (_, i) => glyph(CHARS[theme][i % CHARS[theme].length])));
  gl.uniform3f(p.u('uAccent'), accent[0], accent[1], accent[2]);
  gl.uniform1f(p.u('uFade'), 1);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.BLEND);

  // The same pull as on the loose panels, seen a little slowed.
  const g = f.h * 1.35;
  return {
    canvas,
    duration: 2.7,
    draw(time) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(p.u('uTime'), time);
      const state = bodies.map((b) => {
        const t = Math.max(0, time - b.delay);
        const jolt = Math.min(1, Math.max(0, time) / 0.18); // the last blow loosens every joint
        const e = t * t * (3 - 2 * Math.min(1, t)) * 0.5 + t * 0.5;
        return { b, move: [b.v[0] * t, b.v[1] * t + (g * t * t) / 2, b.v[2] * t - jolt * 1.5] as const, rot: rotation(b.axis, b.spin * e + jolt * 0.012 * Math.sign(b.spin)), lift: Math.min(1, t * 5), gone: Math.min(1, Math.max(0, (t - 0.25) / 1.25)) };
      });
      // Glass is clear, so far pieces are drawn before near ones.
      state.sort((m, n) => m.move[2] - n.move[2]);
      for (const shadow of [true, false]) {
        // Faces of one piece hide each other by depth; shadows lie flat under everything.
        if (shadow) gl.disable(gl.DEPTH_TEST);
        else gl.enable(gl.DEPTH_TEST);
        gl.uniform1f(p.u('uShadow'), shadow ? 1 : 0);
        for (const s of state) {
          if ((shadow && s.lift === 0) || s.gone >= 1 || s.move[1] > f.h * 1.4) continue;
          gl.uniform1f(p.u('uFade'), shadow ? s.lift : 1);
          gl.uniform1f(p.u('uGone'), s.gone);
          gl.uniform3f(p.u('uAt'), ...s.b.at);
          gl.uniform3f(p.u('uMove'), ...s.move);
          gl.uniformMatrix3fv(p.u('uRot'), false, s.rot);
          gl.drawArrays(gl.TRIANGLES, s.b.first, s.b.count);
        }
      }
    },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
      page.width = page.height = 0;
    },
  };
}
