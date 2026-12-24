// The graph's shaders. Positions come from tables (textures) so that moving a package, its sheets,
// its links and its name costs the processor one row of numbers.
import { ATLAS_GLSL, glyph } from '../gl/atlas';
import { CH, CW, SHEET_H, SHEET_ROWS, SHEET_W } from './build';

const f = (n: number) => n.toFixed(5);

const COMMON = /* glsl */ `
  uniform mat4 uCamera; uniform vec3 uEye; uniform float uFocal; uniform vec2 uView; uniform float uTime; uniform float uMix;
  uniform sampler2D uNodes;   // row 0: position, scale  1: rotation  2: light, dim, chosen, fade
  uniform vec2 uFog;          // where it begins, how fast it grows
  vec3 turn(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
  float fog(vec3 p) { return 1. - exp(-max(0., distance(p, uEye) - uFog.x) * uFog.y); }
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  // How far one item is through the change from source to machine code: 0 to 1, each at its own time.
  float changed(float r) { return clamp(uMix * 1.7 - r * .7, 0., 1.); }`;

const SHEETS = /* glsl */ `
  uniform sampler2D uSheets;  // row 0: place, scale  1: yaw, package, lift, length
  vec3 onSheet(int sheet, vec2 at, float rise, out vec3 face, out vec4 state, out int node) {
    vec4 a = texelFetch(uSheets, ivec2(sheet, 0), 0), b = texelFetch(uSheets, ivec2(sheet, 1), 0);
    node = int(b.y + .5);
    vec4 n = texelFetch(uNodes, ivec2(node, 0), 0), q = texelFetch(uNodes, ivec2(node, 1), 0);
    state = texelFetch(uNodes, ivec2(node, 2), 0);
    float s = sin(b.x), c = cos(b.x);
    vec3 p = vec3(at * a.w, rise * a.w + b.z);
    p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s) + a.xyz;
    face = turn(q, vec3(s, 0., c));
    return n.xyz + turn(q, p * n.w);
  }`;

export const PANE_VS = /* glsl */ `${COMMON}${SHEETS}
  out vec2 vAt; flat out float vFoot; flat out float vAbsent; out float vLight; out float vFog; out vec4 vState; flat out int vNode; flat out float vLift; out float vEdge;
  void main() {
    vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    // As long as its text: two numbers in one, for source and for machine code.
    float both = texelFetch(uSheets, ivec2(gl_InstanceID, 1), 0).w, code = floor(both), words = fract(both) * 2.;
    float tall = mix(words, min(code / 256., 1.), smoothstep(0., 1., uMix));
    vAbsent = step(280., code) * smoothstep(.4, 1., uMix);
    vFoot = ${f(SHEET_H / 2)} - ${f(SHEET_H)} * tall;
    vec2 at = vec2((k.x - .5) * ${f(SHEET_W)}, k.y > 0. ? ${f(SHEET_H / 2)} : vFoot);
    vec3 face; vec4 state; int node;
    vec3 p = onSheet(gl_InstanceID, at, 0., face, state, node);
    vec3 toEye = normalize(uEye - p);
    float side = dot(face, toEye);
    vAt = at; vNode = node; vState = state; vFog = fog(p);
    vLight = .5 + .5 * dot(face * sign(side), normalize(vec3(-.45, .75, .55)));
    vEdge = 1. - abs(side);
    vLift = texelFetch(uSheets, ivec2(gl_InstanceID, 1), 0).z;
    gl_Position = uCamera * vec4(p, 1.);
    if (state.w < .01) gl_Position = vec4(2.);
  }`;

export const PANE_FS = /* glsl */ `
  uniform vec3 uBack; uniform vec3 uPane; uniform vec3 uLine; uniform vec3 uAccent; uniform vec3 uGroups[8]; uniform int uGroupOf[80]; uniform float uMix;
  in vec2 vAt; flat in float vFoot; flat in float vAbsent; in float vLight; in float vFog; in vec4 vState; flat in int vNode; flat in float vLift; in float vEdge;
  out vec4 color;
  void main() {
    vec2 half_ = vec2(${f(SHEET_W)}, ${f(SHEET_H)}) * .5;
    vec2 px = fwidth(vAt);
    vec2 d = vec2(half_.x - abs(vAt.x), min(half_.y - vAt.y, vAt.y - vFoot));
    float line = 1. - smoothstep(.8, 1.6, min(d.x / px.x, d.y / px.y));
    float bar = 1. - smoothstep(.6, 1.4, abs(vAt.y - half_.y + .62) / px.y);
    vec3 g = uGroups[uGroupOf[vNode]];
    // What is not in the program has a broken outline and nothing behind it.
    line *= 1. - vAbsent * step(.5, fract((vAt.x - vAt.y) * 1.1));
    // A sheet is smoked glass: darker than the space around it below, catching light at its top edge.
    float sheen = pow(clamp(vAt.y / half_.y * .5 + .5, 0., 1.), 3.) * (1. - uMix * .7);
    vec3 c = uPane * (.55 + .75 * vLight) + g * sheen * .035 + uLine * pow(vEdge, 3.) * .25 * (1. - uMix);
    c = mix(c, g, step(half_.y - .62, vAt.y) * (.24 + .1 * max(vState.x, vState.z)) * (.5 + .5 * vLight));
    c += g * vState.x * .05;
    vec3 edge = mix(uLine, g, .5 + .5 * max(vState.x, vState.z)) * (.8 + .5 * vState.x);
    c = mix(c, edge, max(line, bar * .55) * (.5 + .5 * vLight));
    c = mix(c, uAccent, line * min(1., vLift));
    c = mix(c, mix(uBack, edge, line), vAbsent * .85);
    c = mix(c, uBack, max(vFog, vState.y * .86));
    color = vec4(c, 1.);
  }`;

export const CHAR_VS = /* glsl */ `${COMMON}${SHEETS}${ATLAS_GLSL}
  layout(location = 0) in uint aSheet; layout(location = 1) in float aRand; layout(location = 2) in uvec4 aPlace; layout(location = 3) in uvec4 aMark;
  uniform float uTint;        // from afar a sheet reads as a colour, close by as text
  uniform float uGrow;        // characters stand in for their neighbours when only some are drawn
  uniform vec3 uBack; uniform vec3 uText; uniform vec3 uFaint; uniform vec3 uStrong; uniform vec3 uAccent; uniform vec3 uGroups[8]; uniform int uGroupOf[80];
  uniform float uPass;        // 1 for the names of files, 0 for text
  out vec3 vUv; out vec4 vColor;
  void main() {
    vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    float c = changed(aRand), e = c * c * (3. - 2. * c);
    bool title = aPlace.y == 255u;
    int g = int(c < .5 ? aMark.x : aMark.z), kind = int(c < .5 ? aMark.y : aMark.w);
    // On the way from one to the other a character tries on others.
    if (!title && c > .04 && c < .96 && g > 0) g = 1 + int(hash(aRand * 91. + floor(uTime * 22.)) * 93.);
    vec2 from = vec2(aPlace.xy), to = vec2(aPlace.zw);
    vec2 cell = title ? vec2(aPlace.x, 0.) : mix(from, to, e);
    float big = title ? 1.18 : 1.;
    vec2 at = vec2(-${f(SHEET_W / 2 - 0.3)}, ${f(SHEET_H / 2)}) + vec2((cell.x + .5 + (k.x - .5) * uGrow) * ${f(CW)} * big, title ? -.13 - k.y * ${f(CH)} * big : -.8 - (cell.y + .5 + (k.y - .5) * uGrow) * ${f(CH)});
    vec3 face; vec4 state; int node;
    vec3 p = onSheet(int(aSheet), at, .02 + sin(c * 3.14159) * (.6 + aRand * 2.6), face, state, node);
    gl_Position = g == 0 || state.w < .01 ? vec4(2.) : uCamera * vec4(p, 1.);
    float side = dot(face, normalize(uEye - p));
    vec3 group = uGroups[uGroupOf[node]];
    vec3 col = kind == 1 ? uFaint : kind == 2 ? uStrong : kind == 3 ? group : kind == 4 ? mix(group, uStrong, .25) : kind == 5 ? mix(uText, group, .55) : uText;
    float light = .8 + .3 * dot(face * sign(side), normalize(vec3(-.45, .75, .55)));
    // Seen from behind, or edge on, text is only its shadow.
    float a = side < 0. ? .16 : smoothstep(.02, .32, side);
    if (kind == 1) a *= .72;
    if (!title) a *= 1. - .85 * smoothstep(44., 51.5, cell.x);
    float f = fog(p);
    vColor = vec4(mix(mix(col, group, uTint) * light * (1. + state.x * .25 + state.z * .2), uBack, f), a * state.w * (1. - state.y * .88));
    vUv = vec3(atlasUv(g, k), step(.5, c));
  }`;

export const CHAR_FS = /* glsl */ `
  uniform mediump sampler2DArray uAtlas; uniform float uSoft;
  in vec3 vUv; in vec4 vColor; out vec4 color;
  void main() {
    float a = texture(uAtlas, vUv, uSoft).r;
    // Small characters are lifted a little, or their thin strokes would vanish into grey.
    a = pow(a, .72) * vColor.a;
    if (a < .02) discard;
    color = vec4(vColor.rgb * a, a);
  }`;

export const LINK_VS = /* glsl */ `${COMMON}${ATLAS_GLSL}
  layout(location = 0) in uvec4 aLink; // link, place in the string, character, length of the string
  uniform sampler2D uLinks;   // row 0: from, to, reversed, weight  1: light, dim, bow, spare
  uniform vec3 uBack; uniform vec3 uFaint; uniform vec3 uText; uniform vec3 uAccent; uniform vec3 uGroups[8]; uniform int uGroupOf[80]; uniform float uFlow;
  out vec3 vUv; out vec4 vColor;
  vec3 along(vec3 a, vec3 b, vec3 c, float t) { return mix(mix(a, c, t), mix(c, b, t), t); }
  void main() {
    vec4 l = texelFetch(uLinks, ivec2(int(aLink.x), 0), 0), m = texelFetch(uLinks, ivec2(int(aLink.x), 1), 0);
    vec4 a = texelFetch(uNodes, ivec2(int(l.x), 0), 0), b = texelFetch(uNodes, ivec2(int(l.y), 0), 0);
    float fade = min(texelFetch(uNodes, ivec2(int(l.x), 2), 0).w, texelFetch(uNodes, ivec2(int(l.y), 2), 0).w);
    float n = float(aLink.w);
    float s = l.z > .5 ? n - 1. - float(aLink.y) : float(aLink.y);
    s = mod(s + uTime * uFlow * (.6 + m.x * 1.6), n);
    float t = (s + .5) / n;
    vec3 mid = (a.xyz + b.xyz) * .5, d = b.xyz - a.xyz;
    vec3 bow = mid * .86 + normalize(cross(d, vec3(.13, 1., .21))) * length(d) * m.z + vec3(0., 1.5, 0.);
    vec3 p = along(a.xyz, b.xyz, bow, t);
    vec3 way = normalize(along(a.xyz, b.xyz, bow, t + .01) - p) * (l.z > .5 ? -1. : 1.);
    vec3 eye = normalize(uEye - p), up = normalize(cross(eye, way));
    vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    float size = (.46 + .1 * l.w) * (1. + m.x * .2);
    // A string of characters too small to see becomes a string of specks, never less than a pixel.
    float px = size * uFocal / max(1., distance(p, uEye));
    size *= max(1., 2.6 / px);
    p += way * (k.x - .5) * size * .5 + up * (.5 - k.y) * size;
    gl_Position = uCamera * vec4(p, 1.);
    float f = fog(p), ends = smoothstep(.02, .16, t) * smoothstep(.98, .84, t);
    vec3 col = mix(mix(mix(uFaint, uText, .3), uGroups[uGroupOf[int(l.y)]], .35), mix(uGroups[uGroupOf[int(l.y)]], uAccent, .35), m.x);
    // When a package is done, light runs back along its links to the packages that waited for it.
    float pulse = m.w > 0. && m.w < 1. ? pow(max(0., 1. - abs(t - (1. - m.w)) * 7.), 2.) : 0.;
    // It lets go before it would pass in front of the eye.
    float alpha = (mix(.6, 1., m.x) * (1. - m.y * .93) + pulse * .9 * (1. - m.y)) * smoothstep(9., 20., distance(p, uEye));
    vColor = vec4(mix(mix(col, uGroups[uGroupOf[int(l.y)]] * 1.25, pulse), uBack, f * .92), alpha * ends * fade);
    int g = int(aLink.z);
    if (uMix > .02 && uMix < .98 && g > 0) g = 1 + int(hash(float(aLink.y) + floor(uTime * 20.)) * 93.);
    if (px < 6. && g > 0) g = 14; // too small to be read: a full stop
    vUv = vec3(atlasUv(g, k), step(.5, uMix));
    if (g == 0 || vColor.a < .01) gl_Position = vec4(2.);
  }`;

export const NAME_VS = /* glsl */ `${COMMON}${ATLAS_GLSL}
  layout(location = 0) in uvec4 aName; // package, place in the word, character, length of the word
 
  uniform sampler2D uNames;   // lift above the centre, size in pixels, strength, chosen
  uniform vec3 uBack; uniform vec3 uStrong; uniform vec3 uAccent; uniform vec3 uGroups[8]; uniform int uGroupOf[80];
  out vec3 vUv; out vec4 vColor;
  void main() {
    int node = int(aName.x);
    vec4 n = texelFetch(uNodes, ivec2(node, 0), 0), st = texelFetch(uNodes, ivec2(node, 2), 0), l = texelFetch(uNames, ivec2(node, 0), 0);
    vec4 c = uCamera * vec4(n.xyz + vec3(0., l.x, 0.), 1.);
    vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    bool plate = aName.z == PLATEu;
    vec2 px = plate ? vec2((k.x - .5) * (float(aName.w) * .465 + .5), .86 - k.y * .98) * l.y : vec2((float(aName.y) - float(aName.w) * .5 + k.x) * .465, 1. - k.y) * l.y;
    // On whole pixels, so names stay sharp.
    vec2 at = floor((c.xy / c.w * .5 + .5) * uView) + px;
    gl_Position = vec4((at / uView * 2. - 1.) * c.w, 0., c.w);
    if (c.w < 1. || l.z < .02) gl_Position = vec4(2.);
    float f = fog(n.xyz) * .3;
    vColor = vec4(mix(mix(uStrong, uGroups[uGroupOf[node]], .42 - .42 * l.w), uBack, f), l.z * st.w);
    vUv = vec3(atlasUv(int(aName.z), plate ? vec2(.5) : k), step(.5, uMix));
    if (plate) vColor = vec4(uBack, l.z * st.w * .8);
  }`.replace('PLATEu', `${glyph('█')}u`);

export const DUST_VS = /* glsl */ `${COMMON}${ATLAS_GLSL}
  uniform vec3 uFaint; uniform vec3 uBack; uniform float uFloor;
  out vec3 vUv; out vec4 vColor;
  void main() {
    int side = 72;
    vec2 g = vec2(gl_InstanceID % side, gl_InstanceID / side) - float(side) * .5;
    vec3 p = vec3(g.x * 5.2, uFloor, g.y * 5.2);
    vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    bool cross_ = int(abs(g.x)) % 4 == 0 && int(abs(g.y)) % 4 == 0;
    float size = cross_ ? 1.7 : 1.;
    p += vec3((k.x - .5) * size * .6, 0., (k.y - .5) * size);
    gl_Position = uCamera * vec4(p, 1.);
    float f = fog(p);
    vColor = vec4(uFaint, (cross_ ? .85 : .5) * (1. - f) * smoothstep(185., 80., length(p.xz)));
    vUv = vec3(atlasUv(cross_ ? 11 : 14, k), step(.5, uMix));
  }`;

// The program all of this compiles to: a picture of its window, which arrives as characters.
export const SCREEN_VS = /* glsl */ `${COMMON}
  uniform vec3 uAt; uniform vec2 uSize; uniform vec4 uTurn;
  out vec2 vUv; out float vFog;
  void main() {
    vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    vec3 p = uAt + turn(uTurn, vec3((k - .5) * uSize, 0.));
    vUv = vec2(k.x, 1. - k.y); vFog = fog(p);
    gl_Position = uCamera * vec4(p, 1.);
  }`;
export const SCREEN_FS = /* glsl */ `
  uniform sampler2D uPicA; uniform sampler2D uPicB; uniform mediump sampler2DArray uAtlas; uniform vec2 uSize; uniform float uShow; uniform float uMix; uniform float uTime; uniform float uLight;
  uniform vec3 uBack; uniform vec3 uLine; uniform vec3 uText; uniform vec3 uAccent;
  uniform vec4 uTerm;   // where the terminal's text starts in the picture, and one character of it
  uniform vec3 uRows;   // how many rows, where they end, and a height where there is nothing
  uniform float uBoot;  // seconds since it was run
  uniform int uSay[24]; uniform int uSays;  // what the machine of this page has printed, or -1 for the picture's own words
  in vec2 vUv; in float vFog; out vec4 color;
  ${ATLAS_GLSL}
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec2 cells = vec2(96., 96. * uSize.y / uSize.x * .5), cell = floor(vUv * cells), in_ = fract(vUv * cells);
    float r = hash(cell);
    float t = uShow * 1.6 - r * .45 - vUv.y * .15;
    if (t < .12) discard;
    float side = step(.5, clamp(uMix * 1.7 - r * .7, 0., 1.));
    vec4 a = texture(uPicA, vUv, -.6), b = texture(uPicB, vUv, -.6);
    vec3 pic = mix(a.rgb, b.rgb, side);
    // What the machine prints arrives as it does on a serial line: rows at once, the message by letters.
    vec2 q = (vUv - uTerm.xy) / uTerm.zw;
    float tall_ = fwidth(q.y);
    if (q.x > -.5 && vUv.x < uRows.y && q.y > 0. && q.y < uRows.x) {
      float row = floor(q.y), last = uRows.x - 1., typed = (uBoot - last * .2 - .5) * 15.;
      bool hide = row < last ? uBoot < row * .2 : q.x > typed && typed < 24.;
      if (hide) {
        vec2 blank = vec2(uTerm.x, uRows.z);
        pic = mix(texture(uPicA, blank).rgb, texture(uPicB, blank).rgb, side);
        if (row == last && q.x < max(0., floor(typed)) + 1.) pic = uText;
      }
      if (row == last && uSays >= 0) {
        int k = int(floor(q.x));
        pic = mix(texture(uPicA, vec2(uTerm.x, uRows.z)).rgb, texture(uPicB, vec2(uTerm.x, uRows.z)).rgb, side);
        if (k >= 0 && k < uSays) pic = mix(pic, uText, textureLod(uAtlas, vec3(atlasUv(uSay[k], fract(q)), side), max(0., log2(64. * tall_)) - .4).r);
        else if (k == uSays && uBoot < 90.) pic = uText;
      }
    }
    vec3 mean = mix(textureLod(uPicA, (cell + .5) / cells, 4.).rgb, textureLod(uPicB, (cell + .5) / cells, 4.).rgb, side);
    int g = 1 + int(hash(cell + floor(uTime * 12. + r * 7.)) * 93.);
    float ink = texture(uAtlas, vec3(atlasUv(g, in_), side), -.5).r;
    vec3 c = mix(uBack + (uText * .35 + mean * 1.6) * ink, pic, smoothstep(.62, .74, t));
    vec2 px = fwidth(vUv), d = min(vUv, 1. - vUv);
    float line = 1. - smoothstep(1.2, 2., min(d.x / px.x, d.y / px.y));
    c = mix(c, mix(uLine * 1.4, uAccent, uLight), line);
    color = vec4(mix(c, uBack, vFog * .6), 1.);
  }`;

export const ROWS_OF_TEXT = SHEET_ROWS;
