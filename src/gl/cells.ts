// Pictures and large type in the site's characters. One small WebGL canvas, shared by the whole page,
// turns any picture into a grid of characters by how bright each cell is; the result is copied to a
// plain canvas over the real thing, which stays in the page underneath.
import { theme } from '../ui/env';
import { atlas, ATLAS_GLSL, glyph } from './atlas';
import { program, type Program } from './gl';

const VS = `out vec2 vAt; void main() { vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1); vAt = k; gl_Position = vec4(k * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }`;
const FS = /* glsl */ `
  uniform sampler2D uPic; uniform mediump sampler2DArray uAtlas; uniform vec2 uSize; uniform vec2 uCell; uniform float uShow; uniform float uTime;
  uniform vec3 uPointer; uniform float uFace; uniform int uRamp[24]; uniform vec3 uGround; uniform float uType;
  in vec2 vAt; out vec4 color;
  ${ATLAS_GLSL}
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec2 px = vAt * uSize, cell = floor(px / uCell), in_ = fract(px / uCell), mid = (cell + .5) * uCell / uSize;
    float lod = log2(max(uCell.x * float(textureSize(uPic, 0).x) / uSize.x, 1.));
    vec4 c = textureLod(uPic, mid, lod);
    float r = hash(cell);
    // Each cell has its own moment to become the picture; near the pointer it goes back.
    float d = distance(px, uPointer.xy) / uPointer.z;
    float t = uShow * 1.45 - r * .32 - mid.x * .1;
    if (uPointer.z > 1.) t -= (1. - smoothstep(.35, 1., d + (r - .5) * .35)) * 1.5;
    float sharp = smoothstep(.0, .13, t - .86);
    vec4 real = texture(uPic, vAt);
    if (sharp >= 1.) { color = uType > .5 ? vec4(0.) : vec4(real.rgb, 1.); if (uType < .5) color = vec4(0.); return; }
    float lum = dot(c.rgb, vec3(.3, .55, .15)) * c.a;
    // Pictures of a dark program are dark: lift them so the characters can be told apart.
    float ink = uType > .5 ? c.a : clamp(pow(lum * 1.7, .62), 0., 1.);
    float step_ = floor(uTime * 14. + r * 9.);
    float churn = (1. - smoothstep(.1, .8, t)) * (hash(cell + step_) - .5) * .5;
    int g = uRamp[int(clamp(ink + churn, 0., .999) * 24.)];
    float a = texture(uAtlas, vec3(atlasUv(g, in_), uFace), -.6).r;
    vec3 tint = uType > .5 ? c.rgb / max(c.a, .001) : mix(c.rgb * 1.9, vec3(lum) * 2., .15) + .05;
    float seen = smoothstep(-.32, .12, t + .1);
    float back = uType > .5 ? 0. : seen;
    vec3 paint = mix(uGround, tint, a * ink * 1.2 * seen);
    float alpha = uType > .5 ? a * seen * step(.04, ink) : back;
    alpha *= 1. - sharp;
    color = vec4((uType > .5 ? tint : paint) * alpha, alpha);
  }`;

// From empty to full, as ink on the cell.
const RAMPS = { source: " .`':,;-~+=<>i!lrcx*0%#@", binary: '  ..11772fcc5533ed4a69b08' };

export interface Cells {
  /** Draws a picture (already uploaded) into a 2D canvas. show: 0 characters … 1 the picture itself. */
  draw(into: HTMLCanvasElement, picture: Picture, o: { show: number; time: number; cell: number; type?: boolean; pointer?: [number, number, number] }): void;
  picture(source: TexImageSource, w: number, h: number): Picture;
  drop(p: Picture): void;
}
export interface Picture {
  texture: WebGLTexture;
  w: number;
  h: number;
}

let shared: Promise<Cells | null> | null = null;
export const cells = (): Promise<Cells | null> => (shared ??= make().catch(() => null));

async function make(): Promise<Cells | null> {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  const p: Program = program(gl, VS, FS);
  const chars = await atlas(gl, 600);
  const vao = gl.createVertexArray();
  const ground = () => {
    const c = getComputedStyle(document.documentElement).getPropertyValue('--deep').trim();
    return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as [number, number, number];
  };
  return {
    picture(source, w, h) {
      const texture = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return { texture, w, h };
    },
    drop: (x) => gl.deleteTexture(x.texture),
    draw(into, pic, o) {
      const { width: w, height: h } = into;
      if (!w || !h) return;
      if (canvas.width < w || canvas.height < h) {
        canvas.width = Math.max(canvas.width, w);
        canvas.height = Math.max(canvas.height, h);
      }
      const k = w / (into.clientWidth || w);
      gl.viewport(0, canvas.height - h, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(p.program);
      gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, pic.texture);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, chars);
      gl.uniform1i(p.u('uPic'), 1);
      gl.uniform1i(p.u('uAtlas'), 4);
      gl.uniform2f(p.u('uSize'), w, h);
      // Whole pixels, or the characters would shimmer.
      const ch = Math.max(5, Math.round(o.cell * k));
      gl.uniform2f(p.u('uCell'), Math.max(3, Math.round(ch * 0.56)), ch);
      gl.uniform1f(p.u('uShow'), o.show);
      gl.uniform1f(p.u('uTime'), o.time % 100);
      gl.uniform1f(p.u('uType'), o.type ? 1 : 0);
      const [x, y, r] = o.pointer ?? [0, 0, 0];
      gl.uniform3f(p.u('uPointer'), x * k, y * k, r * k);
      const t = theme();
      gl.uniform1f(p.u('uFace'), t === 'binary' ? 1 : 0);
      gl.uniform1iv(p.u('uRamp'), [...RAMPS[t].padEnd(24, '8')].slice(0, 24).map(glyph));
      gl.uniform3f(p.u('uGround'), ...ground());
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const g = into.getContext('2d')!;
      g.clearRect(0, 0, w, h);
      g.drawImage(canvas, 0, 0, w, h, 0, 0, w, h);
    },
  };
}
