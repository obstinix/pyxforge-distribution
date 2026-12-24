// What a brick is made of: a solid in the logo's three colours, printed with source code. The print is not
// a picture: each pixel looks up its character, so it is as sharp as the screen allows from any distance.
import { CanvasTexture, Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, NearestFilter, RedFormat, UnsignedByteType, type Texture } from 'three';
import { BRICK, CELLS, COLS, FLAT_ROWS, LINES, ROWS } from './shape';

const PER_ROW = 16;
const GLYPH = [64, 112] as const;
const FONT = 82;
/** How much of its cell in the texture a character is wide: the rest keeps neighbours apart. */
const WIDE = (FONT * 0.62) / GLYPH[0];

/** Every printable character once, white on black. */
async function letters(sharp: number): Promise<Texture> {
  await document.fonts.load(`700 ${FONT}px "PF Source"`);
  const c = document.createElement('canvas');
  c.width = GLYPH[0] * PER_ROW;
  c.height = GLYPH[1] * 6;
  const g = c.getContext('2d', { alpha: false })!;
  g.font = `700 ${FONT}px "PF Source", monospace`;
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  for (let i = 0; i < 95; i++) g.fillText(String.fromCharCode(32 + i), ((i % PER_ROW) + 0.5) * GLYPH[0], (Math.floor(i / PER_ROW) + 0.74) * GLYPH[1]);
  const t = new CanvasTexture(c);
  t.flipY = false;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = sharp;
  return t;
}

const table = (data: Uint8Array<ArrayBuffer>, w: number, h: number): Texture => {
  const t = new DataTexture(data, w, h, RedFormat, UnsignedByteType);
  t.minFilter = t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
};

/** The lines of all bricks under each other, one character a pixel. */
const print = (bricks: { lines: string }[]): Texture => {
  const data = new Uint8Array(COLS * LINES * bricks.length);
  bricks.forEach((b, i) => b.lines.split('\n').forEach((l, y) => [...l].forEach((ch, x) => (data[(i * LINES + y) * COLS + x] = Math.max(0, ch.charCodeAt(0) - 32)))));
  return table(data, COLS, LINES * bricks.length);
};

/** Where there is a brick in the solid: for the dark where bricks meet. */
const grid = (): Texture => {
  const data = new Uint8Array(4 * 24);
  for (const [x, y, z] of CELLS) data[(y * 4 + z) * 4 + x] = 255;
  return table(data, 4, 24);
};

const COMMON = /* glsl */ `
  varying vec3 vAt; varying vec3 vSide; varying vec3 vCell; varying float vId; varying float vFree;`;

const LOOKUPS = /* glsl */ `
  uniform sampler2D uLetters; uniform sampler2D uPrint; uniform sampler2D uGrid;
  uniform vec3 uFace[3]; uniform vec3 uInk[3];
  const vec3 SIZE = vec3(${BRICK.map((v) => v.toFixed(4)).join(', ')});
  float full(ivec3 c) { return any(lessThan(c, ivec3(0))) || c.x > 3 || c.y > 5 || c.z > 3 ? 0. : step(.5, texelFetch(uGrid, ivec2(c.x, c.y * 4 + c.z), 0).r); }
  // The solid's own directions: its rows go down and its depth goes back.
  ivec3 way(vec3 v) { return ivec3(round(v * vec3(1., -1., -1.))); }`;

const PAINT = /* glsl */ `
  vec3 turned = abs(vSide);
  int axis = turned.x >= turned.y && turned.x >= turned.z ? 0 : turned.y >= turned.z ? 1 : 2;
  float sign_ = axis == 0 ? sign(vSide.x) : axis == 1 ? sign(vSide.y) : sign(vSide.z);
  vec3 out_ = axis == 0 ? vec3(sign_, 0., 0.) : axis == 1 ? vec3(0., sign_, 0.) : vec3(0., 0., sign_);
  vec3 across = axis == 0 ? vec3(0., 0., 1.) : vec3(1., 0., 0.), upward = axis == 1 ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
  // ---- the print
  vec2 q = axis == 2 ? vec2(vAt.x * sign_, vAt.y) : axis == 0 ? vec2(-vAt.z * sign_, vAt.y) : vec2(vAt.x, -vAt.z * sign_);
  int side = axis == 2 ? (sign_ > 0. ? 0 : 2) : axis == 0 ? (sign_ > 0. ? 1 : 3) : (sign_ > 0. ? 4 : 5);
  float rows = axis == 1 ? ${FLAT_ROWS}. : ${ROWS}.;
  vec2 c = vec2(q.x / .87 + .5, .5 - q.y / .86) * vec2(${COLS}., rows);
  vec2 dx = dFdx(c), dy = dFdy(c);
  float ink = 0.;
  if (c.x > 0. && c.x < ${COLS}. && c.y > 0. && c.y < rows) {
    ivec2 k = ivec2(floor(c));
    int from = side < 4 ? side * ${ROWS} : ${4 * ROWS} + (side - 4) * ${FLAT_ROWS};
    int ch = int(texelFetch(uPrint, ivec2(k.x, int(vId + .5) * ${LINES} + from + k.y), 0).r * 255. + .5);
    vec2 in_ = fract(c), all_ = vec2(${PER_ROW}., 6.), wide = vec2(${WIDE.toFixed(4)}, 1.);
    vec2 uv = (vec2(float(ch % ${PER_ROW}), float(ch / ${PER_ROW})) + vec2((in_.x - .5) * wide.x + .5, in_.y)) / all_;
    ink = textureGrad(uLetters, uv, dx * wide / all_, dy * wide / all_).r;
  }
  // ---- the dark where bricks meet
  float meets = 0., seam = 1.;
  ivec3 here = ivec3(round(vCell)), front = here + way(out_);
  vec2 at = vec2(dot(vAt, across), dot(vAt, upward)), size = vec2(dot(SIZE, across), dot(SIZE, upward));
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
    if (i == 0 && j == 0) continue;
    ivec3 by = way(across * float(i) + upward * float(j));
    vec2 d = vec2(i == 0 ? 0. : .5 - at.x * float(i), j == 0 ? 0. : .5 - at.y * float(j)) * size;
    float stands = full(front + by);
    meets += stands * (i * j == 0 ? .62 : .34) * exp(-length(d) * 2.3);
    if (i * j == 0) seam *= mix(1., .1 + .9 * smoothstep(.012, .062, i == 0 ? d.y : d.x), full(here + by) * (1. - stands));
  }
  // A side that looks at another brick is only seen in the crack between them.
  seam *= mix(1., .05, full(front));
  float dark = mix(exp(-meets), 1., vFree);
  seam = mix(seam, 1., vFree);
  diffuseColor.rgb = mix(uFace[axis], uInk[axis], pow(ink, .8) * .95) * mix(1., dark, .55) * seam;`;

export async function material(bricks: { lines: string }[], sharp: number): Promise<MeshStandardMaterial> {
  const m = new MeshStandardMaterial({ roughness: 0.62, metalness: 0, envMapIntensity: 1 });
  const own = {
    uLetters: { value: await letters(sharp) },
    uPrint: { value: print(bricks) },
    uGrid: { value: grid() },
    // The right side, the top and the front, and the ink on each.
    uFace: { value: ['#ec5f74', '#7a2734', '#e9e1d3'].map((c) => new Color(c)) },
    uInk: { value: ['#43101b', '#26060c', '#2b231b'].map((c) => new Color(c)) },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 aCell; attribute float aFree;${COMMON}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n  vAt = position / vec3(${BRICK.map((v) => v.toFixed(4)).join(', ')}); vSide = normal; vCell = aCell; vId = float(gl_InstanceID); vFree = aFree;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>${COMMON}${LOOKUPS}`)
      .replace('#include <color_fragment>', PAINT)
      .replace('#include <aomap_fragment>', '  reflectedLight.indirectDiffuse *= dark; reflectedLight.indirectSpecular *= dark * dark * seam; reflectedLight.directSpecular *= seam;');
  };
  return m;
}
