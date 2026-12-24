// The graph's shaders. Positions come from tables (textures) so that moving a package, its sheets,
// its links and its name costs the processor one row of numbers.
import { ATLAS_GLSL, glyph } from '../gl/atlas';
import { CH, CW, SHEET_H, SHEET_ROWS, SHEET_W } from './build';

const f = (n: number) => n.toFixed(5);

const COMMON = /* glsl */ `
  uniform mat4 uCamera; uniform vec3 uEye; uniform float uFocal; uniform vec2 uView; uniform float uTime;
  uniform sampler2D uNodes;   // row 0: position, scale  1: rotation  2: light
  uniform vec2 uFog;          // where it begins, how fast it grows
  vec3 turn(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
  float fog(vec3 p) { return 1. - exp(-max(0., distance(p, uEye) - uFog.x) * uFog.y); }`;

// The light the block on the home page stands in: a lamp in front and above, a pale ceiling, and a long
// lamp on each side. It stays with the eye, as it does there.
const LIGHT = /* glsl */ `
  uniform vec3 uSun; uniform vec3 uUp; uniform vec3 uRight;
  float lit(vec3 n) { return .3 + .3 * max(0., dot(n, uUp)) + .72 * max(0., dot(n, uSun)) + .34 * abs(dot(n, uRight)); }`;

// Print is lines of grey from afar and characters close by. How tall a character is, in pixels, says which.
const NEAR = 'smoothstep(4.2, 6.6, px)';

const SHEETS = /* glsl */ `
  uniform sampler2D uSheets;  // row 0: place, scale  1: yaw, package, spare, length  2: the one in front, neighbours, how thick
  vec3 onSheet(int sheet, vec3 at, out mat3 way, out float light, out int node) {
    vec4 a = texelFetch(uSheets, ivec2(sheet, 0), 0), b = texelFetch(uSheets, ivec2(sheet, 1), 0);
    node = int(b.y + .5);
    vec4 n = texelFetch(uNodes, ivec2(node, 0), 0), q = texelFetch(uNodes, ivec2(node, 1), 0);
    light = texelFetch(uNodes, ivec2(node, 2), 0).x;
    float s = sin(b.x), c = cos(b.x);
    way = mat3(turn(q, vec3(c, 0., -s)), turn(q, vec3(0., 1., 0.)), turn(q, vec3(s, 0., c)));
    return n.xyz + (way * (at * a.w) + turn(q, a.xyz)) * n.w;
  }`;

// A file is a slab: its front is printed, its side has the colour of its part of the work, its top the dark
// shade of that colour. The same three as on the block.
export const PANE_VS = /* glsl */ `${COMMON}${SHEETS}
  out vec3 vAt; out float vFog; flat out int vSide; flat out int vNode; flat out float vGlow; flat out float vFoot; flat out vec4 vNext; flat out mat3 vWay; flat out int vSheet;
  void main() {
    vSheet = gl_InstanceID;
    // Six sides of two triangles: right, left, top, bottom, front, back.
    vSide = gl_VertexID / 6;
    int c = gl_VertexID % 6;
    vec2 k = vec2(c == 1 || c == 2 || c == 4 ? 1. : -1., c == 2 || c == 4 || c == 5 ? 1. : -1.);
    float s = vSide % 2 == 0 ? 1. : -1.;
    vec3 u = vSide < 2 ? vec3(s, k.y, k.x) : vSide < 4 ? vec3(k.x, s, k.y) : vec3(k, s);
    vNext = texelFetch(uSheets, ivec2(gl_InstanceID, 2), 0);
    // As long as its text.
    vFoot = ${f(SHEET_H / 2)} - ${f(SHEET_H)} * texelFetch(uSheets, ivec2(gl_InstanceID, 1), 0).w;
    vAt = vec3(u.x * ${f(SHEET_W / 2)}, mix(vFoot, ${f(SHEET_H / 2)}, u.y * .5 + .5), (u.z * .5 - .5) * vNext.w);
    vec3 p = onSheet(gl_InstanceID, vAt, vWay, vGlow, vNode);
    vFog = fog(p);
    gl_Position = uCamera * vec4(p, 1.);
  }`;

export const PANE_FS = /* glsl */ `${LIGHT}
  uniform vec3 uBack; uniform vec3 uPaper; uniform vec3 uInk; uniform vec3 uFaint; uniform vec3 uGroups[8]; uniform int uGroupOf[80];
  uniform sampler2D uRows; // for each sheet, its lines: from, to, how full, how much is a comment
  in vec3 vAt; in float vFog; flat in int vSide; flat in int vNode; flat in float vGlow; flat in float vFoot; flat in vec4 vNext; flat in mat3 vWay; flat in int vSheet;
  out vec4 color;
  /** How much of a pixel lies within some distance of a middle line, when a pixel is this wide. */
  float over(float far, float half_, float wide) { return clamp((half_ - far) / wide + .5, 0., 1.) * min(1., 2. * half_ / wide); }
  vec3 print(vec3 paper) {
    vec2 at = vec2(vAt.x + ${f(SHEET_W / 2 - 0.3)}, ${f(SHEET_H / 2)} - vAt.y);
    bool title = at.y < .66;
    float big = title ? 1.18 : 1.;
    vec2 cell = vec2(at.x / ${f(CW)}, title ? (at.y - .13) / ${f(CH)} : (at.y - .8) / ${f(CH)}) / big, wide = fwidth(vec2(at.x / ${f(CW)}, at.y / ${f(CH)})) / big;
    float px = 1. / wide.y;
    int row = title ? 0 : int(floor(cell.y)) + 1;
    if (row < 0 || row > ${SHEET_ROWS} || cell.y < 0. || (title && cell.y > 1.)) return paper;
    vec4 line = texelFetch(uRows, ivec2(row, vSheet), 0) * vec4(255., 255., 1., 1.);
    float ink = clamp((cell.x - line.x) / wide.x + .5, 0., 1.) * clamp((line.y - cell.x) / wide.x + .5, 0., 1.) * over(abs(fract(cell.y) - .5), .27, wide.y);
    ink *= line.z * (title ? .95 : .72) * (1. - ${NEAR});
    if (!title) ink *= 1. - .85 * smoothstep(44., 51.5, cell.x);
    return mix(paper, mix(uInk, uFaint, line.w), ink);
  }
  void main() {
    vec3 half_ = vec3(${f(SHEET_W / 2)}, ${f(SHEET_H / 2)}, 0.), group = uGroups[uGroupOf[vNode]];
    vec3 c = vSide > 3 ? uPaper : vSide < 2 ? group : group * .5;
    if (vSide == 4) c = print(c);
    // The corners are broken: a narrow slope that catches the light of the side it leads to.
    vec3 low = vec3(-half_.x, vFoot, -vNext.w), away = min(vAt - low, half_ - vAt);
    vec3 to = sign(vAt * 2. - low - half_) * (1. - smoothstep(vec3(0.), max(vec3(.09), fwidth(vAt) * 1.5), away));
    vec3 out_ = vec3(vSide == 0 ? 1. : vSide == 1 ? -1. : 0., vSide == 2 ? 1. : vSide == 3 ? -1. : 0., vSide == 4 ? 1. : vSide == 5 ? -1. : 0.);
    vec3 n = normalize(vWay * (out_ + to * (1. - abs(out_)) * .9));
    float light = lit(n) * vGlow;
    // Where slabs stand close together it is dark between them.
    int beside = int(vNext.z);
    if (vSide == 4 && (beside & 1) == 1) {
      vec2 d = max(abs(vAt.xy - vNext.xy) - half_.xy, 0.);
      light *= 1. - .6 * exp(-length(d) * 2.4);
    }
    if ((vSide == 0 || vSide == 2) && (beside & 2) == 2) light *= 1. - .45 * exp(-(vAt.z - low.z) * 2.6);
    // The inside of a drum is hardly to be seen.
    if (vSide == 5) light *= (beside & 4) == 4 ? .12 : .6;
    color = vec4(mix(c * light, uBack, vFog), 1.);
  }`;

export const CHAR_VS = /* glsl */ `${COMMON}${SHEETS}${LIGHT}${ATLAS_GLSL}
  layout(location = 0) in uint aSheet; layout(location = 1) in uvec4 aMark; // column, row, character, kind
  uniform vec3 uBack; uniform vec3 uInk; uniform vec3 uFaint; uniform vec3 uRed;
  out vec2 vUv; out vec4 vColor;
  void main() {
    vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    bool title = aMark.y == 255u;
    int g = int(aMark.z), kind = int(aMark.w);
    vec2 cell = title ? vec2(aMark.x, 0.) : vec2(aMark.xy);
    float big = title ? 1.18 : 1.;
    vec2 at = vec2(-${f(SHEET_W / 2 - 0.3)}, ${f(SHEET_H / 2)}) + vec2((cell.x + k.x) * ${f(CW)} * big, title ? -.13 - k.y * ${f(CH)} * big : -.8 - (cell.y + k.y) * ${f(CH)});
    mat3 way; float glow; int node;
    vec3 p = onSheet(int(aSheet), vec3(at, .015), way, glow, node);
    float side = dot(way[2], normalize(uEye - p));
    // Dark ink; comments are thinner, and what is quoted is in the maroon of the logo.
    vec3 ink = kind == 1 ? uFaint : kind == 3 || kind == 4 ? uRed : uInk;
    float px = ${f(CH)} * texelFetch(uSheets, ivec2(int(aSheet), 0), 0).w * uFocal / max(1., distance(p, uEye));
    float a = smoothstep(.02, .3, side) * ${NEAR};
    if (!title) a *= 1. - .85 * smoothstep(44., 51.5, cell.x);
    vColor = vec4(mix(ink * lit(way[2]) * glow, uBack, fog(p)), a);
    gl_Position = g == 0 || a < .02 ? vec4(2.) : uCamera * vec4(p, 1.);
    vUv = atlasUv(g, k);
  }`;

export const CHAR_FS = /* glsl */ `
  uniform sampler2D uAtlas; uniform float uSoft;
  in vec2 vUv; in vec4 vColor; out vec4 color;
  void main() {
    float a = texture(uAtlas, vUv, uSoft).r;
    // Small characters are lifted a little, or their thin strokes would vanish into grey.
    a = pow(a, .72) * vColor.a;
    if (a < .02) discard;
    color = vec4(vColor.rgb * a, a);
  }`;

export const LINK_VS = /* glsl */ `${COMMON}${ATLAS_GLSL}
  layout(location = 0) in uvec4 aLink; // link, place in the string, character, length of the string
  uniform sampler2D uLinks;   // row 0: from, to, reversed, weight  1: light, how far it is drawn, bow, from its end
  uniform vec3 uBack; uniform vec3 uPaper; uniform vec3 uGroups[8]; uniform int uGroupOf[80];
  out vec2 vUv; out vec4 vColor;
  vec3 along(vec3 a, vec3 b, vec3 c, float t) { return mix(mix(a, c, t), mix(c, b, t), t); }
  void main() {
    vec4 l = texelFetch(uLinks, ivec2(int(aLink.x), 0), 0), m = texelFetch(uLinks, ivec2(int(aLink.x), 1), 0);
    vec4 a = texelFetch(uNodes, ivec2(int(l.x), 0), 0), b = texelFetch(uNodes, ivec2(int(l.y), 0), 0);
    float n = float(aLink.w);
    float s = l.z > .5 ? n - 1. - float(aLink.y) : float(aLink.y);
    s = mod(s + uTime * 4., n);
    float t = (s + .5) / n;
    vec3 mid = (a.xyz + b.xyz) * .5, d = b.xyz - a.xyz;
    vec3 bow = mid * .86 + normalize(cross(d, vec3(.13, 1., .21))) * length(d) * m.z + vec3(0., 1.5, 0.);
    vec3 p = along(a.xyz, b.xyz, bow, t);
    vec3 way = normalize(along(a.xyz, b.xyz, bow, t + .01) - p) * (l.z > .5 ? -1. : 1.);
    vec3 eye = normalize(uEye - p), up = normalize(cross(eye, way));
    vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    float size = .5 + .1 * l.w;
    // Characters too small to be read join up to a line, a dash for each import, never thinner than this.
    float px = size * uFocal / max(1., distance(p, uEye));
    bool line = px < 6.;
    p += line ? way * (k.x - .5) * length(d) * 1.12 / n + up * (.5 - k.y) * size * 1.9 / px : way * (k.x - .5) * size * .5 + up * (.5 - k.y) * size;
    gl_Position = uCamera * vec4(p, 1.);
    float ends = smoothstep(.02, .16, t) * smoothstep(.98, .84, t);
    // It is drawn from the package pointed at to the other one.
    float drawn = 1. - smoothstep(m.y * 1.12 - .12, m.y * 1.12, m.w > .5 ? 1. - t : t);
    // It lets go before it would pass in front of the eye.
    float alpha = m.x * drawn * ends * smoothstep(12., 30., distance(p, uEye));
    vColor = vec4(mix(mix(uPaper, uGroups[uGroupOf[int(l.y)]], .5), uBack, fog(p) * .5), alpha);
    int g = int(aLink.z);
    vUv = line && g > 0 ? atlasUv(int(FULLu), vec2(.5)) : atlasUv(g, k);
    if (g == 0 || vColor.a < .01) gl_Position = vec4(2.);
  }`.replace('FULLu', `${glyph('█')}u`);

export const NAME_VS = /* glsl */ `${COMMON}${ATLAS_GLSL}
  layout(location = 0) in uvec4 aName; // package, place in the word, character, length of the word
  uniform sampler2D uNames;   // lift above the centre, size in pixels, strength
  uniform vec3 uBack; uniform vec3 uPaper;
  out vec2 vUv; out vec4 vColor;
  void main() {
    int node = int(aName.x);
    vec4 n = texelFetch(uNodes, ivec2(node, 0), 0), l = texelFetch(uNames, ivec2(node, 0), 0);
    vec4 c = uCamera * vec4(n.xyz + vec3(0., l.x, 0.), 1.);
    vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    bool plate = aName.z == PLATEu;
    vec2 px = plate ? vec2((k.x - .5) * (float(aName.w) * .465 + .5), .86 - k.y * .98) * l.y : vec2((float(aName.y) - float(aName.w) * .5 + k.x) * .465, 1. - k.y) * l.y;
    // On whole pixels, so names stay sharp.
    vec2 at = floor((c.xy / c.w * .5 + .5) * uView) + px;
    gl_Position = vec4((at / uView * 2. - 1.) * c.w, 0., c.w);
    if (c.w < 1. || l.z < .02) gl_Position = vec4(2.);
    vColor = plate ? vec4(uBack, l.z * .8) : vec4(uPaper, l.z);
    vUv = atlasUv(int(aName.z), plate ? vec2(.5) : k);
  }`.replace('PLATEu', `${glyph('█')}u`);

// The floor, for what has fallen on it.
export const FLOOR_VS = /* glsl */ `${COMMON}${ATLAS_GLSL}
  uniform vec3 uGrey; uniform vec3 uBack; uniform float uFloor;
  out vec2 vUv; out vec4 vColor;
  void main() {
    int side = 72;
    vec2 g = vec2(gl_InstanceID % side, gl_InstanceID / side) - float(side) * .5;
    vec3 p = vec3(g.x * 5.2, uFloor, g.y * 5.2);
    vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    p += vec3((k.x - .5) * .6, 0., k.y - .5);
    gl_Position = uCamera * vec4(p, 1.);
    vColor = vec4(uGrey, .6 * (1. - fog(p)) * smoothstep(185., 80., length(p.xz)));
    vUv = atlasUv(14, k);
  }`;
