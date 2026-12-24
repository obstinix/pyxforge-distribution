// The picture that closes every page: the compass and the sea of the background, engraved. There is nothing in
// it but lines on black. They lie on the form (scene.ts says how), and they grow thicker with the light, which
// follows the pointer. The shader keeps them equally far apart for the eye: where a surface turns away and they
// would crowd together, every second one thins out and ends, as under an engraver's hand.
import { lookAt, multiply, perspective, programs, type Program, type Vec3 } from '../gl/gl';
import { breath, calm } from '../ui/env';
import { Spring } from '../ui/spring';
import { compass, STRIDE, WAVES } from './scene';

/** The distance between two lines, in CSS pixels. */
const STEP = 4.4;
/** How far the eye is from the compass, and how high over the water, in the lengths of scene.ts. */
const AWAY = 5.6;
const HIGH = 0.42;
/** Rows of the sea, from the eye to the horizon. */
const ROWS = 420;
/** The side of the picture that the lamp sees, for the shadows. */
const SHADOW = 1024;

const COMMON = /* glsl */ `
  uniform vec2 uSize;      // the picture, in CSS pixels
  uniform vec2 uMiddle;    // where the compass is and where the horizon is, from the lower left corner
  uniform float uUnit;     // pixels for each radian
  uniform float uFine;     // points of the display for each CSS pixel
  uniform vec3 uLight;
  const vec3 EYE = vec3(0., ${(-AWAY).toFixed(2)}, ${HIGH.toFixed(2)});
  // All around the eye a pixel is the same angle: so waves at the far left are as wide as those before it.
  vec4 seen(vec3 p) {
    vec3 d = p - EYE;
    float r = length(d.xy);
    return vec4((uMiddle + vec2(atan(d.x, d.y), d.z / r) * uUnit) / uSize * 2. - 1., clamp((r - .4) / 70., 0., 1.) * 2. - 1., 1.);
  }
`;
const LINES = /* glsl */ `
  out vec4 ink;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
  }
  // How much of this point is under a line. s counts the lines, tone is how much of the surface they cover.
  float engrave(float s, float tone) {
    float many = max(length(vec2(dFdx(s), dFdy(s))), 1e-5), want = ${STEP.toFixed(1)} * uFine;
    float level = log2(many * want), octave = floor(level), more = level - octave, k = exp2(-octave);
    float x = s * k, apart = 1. / (many * k);           // points from line to line, between a half and a whole step
    float i = floor(x + .5), off = abs(x - i) * apart;
    float left = 1. - smoothstep(.25, 1., more);        // what is left of every second line
    float even = 2. * tone * apart / (1. + left);
    float wide = mod(i, 2.) < .5 ? even : even * left;
    return clamp(min(wide, apart * 1.2) * .5 - off + .5, 0., 1.) * min(1., wide * 1.4);
  }
  // The picture comes out of the black above and goes back into it below.
  float edges() {
    float y = gl_FragCoord.y / uFine / uSize.y;
    return smoothstep(0., .2, y) * (1. - smoothstep(.74, 1., y));
  }
  // Where the light is in the picture.
  vec2 moon() { return uMiddle + vec2(atan(uLight.x - EYE.x, uLight.y - EYE.y), (uLight.z - EYE.z) / length(uLight.xy - EYE.xy)) * uUnit; }
  void draw(float cover) { ink = vec4(vec3(.914, .882, .827) * cover, 1.); }
`;

/** The shadow that the compass throws: how much of the light arrives at a point. */
const SHADE = /* glsl */ `
  uniform highp sampler2DShadow uShade;
  uniform mat4 uLamp;
  float lamp(vec3 p, float slope) {
    vec4 q = uLamp * vec4(p.x, p.z, -p.y, 1.);
    vec3 s = q.xyz / q.w * .5 + .5;
    if (q.w <= 0. || max(abs(s.x - .5), abs(s.y - .5)) > .49) return 1.;
    float sum = 0.;
    for (int i = 0; i < 4; i++) sum += texture(uShade, vec3(s.xy + (vec2(i & 1, i >> 1) - .5) / 900., s.z - .0006 - .0016 * slope));
    return sum * .25;
  }
`;
const SHADE_VS = 'layout(location = 0) in vec3 aAt; uniform mat4 uLamp; void main() { gl_Position = uLamp * vec4(aAt.x, aAt.z, -aAt.y, 1.); }';

const SOLID_VS = /* glsl */ `
  ${COMMON}
  layout(location = 0) in vec3 aAt; layout(location = 1) in vec3 aOut; layout(location = 2) in vec4 aLook;
  uniform float uHalo;     // so much larger, in pixels, for the black round everything
  out vec3 vAt; out vec3 vOut; out vec4 vLook;
  void main() {
    vAt = aAt; vOut = aOut; vLook = aLook;
    gl_Position = seen(aAt);
    if (uHalo > 0.) {
      vec4 to = seen(aAt + aOut * .02);
      vec2 way = (to.xy - gl_Position.xy) * uSize;
      gl_Position.xy += way / max(length(way), 1e-4) * uHalo * 2. / uSize;
      gl_Position.z += .0012;
    }
  }
`;
const SOLID_FS = /* glsl */ `
  ${COMMON}
  ${LINES}
  ${SHADE}
  uniform float uHalo;
  uniform sampler2D uLetters;
  in vec3 vAt; in vec3 vOut; in vec4 vLook;
  void main() {
    if (uHalo > 0.) { ink = vec4(0., 0., 0., 1.); return; }
    vec3 n = normalize(vOut), v = normalize(EYE - vAt), way = uLight - vAt, l = normalize(way);
    if (dot(n, v) < 0.) n = -n;
    float near = 1. / (1. + dot(way, way) * .09);
    float lit = max(dot(n, l), 0.);
    float shade = lamp(vAt + n * .012, 1. - lit);
    // What a polished ring mirrors: a pale strip of sky over a dark sea.
    vec3 r = reflect(-v, n);
    float sky = smoothstep(-.05, .3, r.z) - .75 * smoothstep(.35, .8, r.z);
    float shine = pow(max(dot(r, l), 0.), 14.) * shade;
    float light = vLook.y, tone;
    if (vLook.w > 1.5) {
      float a = texture(uLetters, vLook.xy).r;
      draw(a * smoothstep(0., .5, edges()));
      ink.a = max(a, smoothstep(.06, .3, textureLod(uLetters, vLook.xy, 2.5).r));
      return;
    }
    tone = light * (.10 + .20 * sky * vLook.z + 1.15 * lit * near * shade) + shine * vLook.z * near * .8;
    tone *= edges();
    draw(vLook.w > .5 ? smoothstep(.0, .55, tone) : engrave(vLook.x, min(tone, .92)));
  }
`;

/** Works out the sea, once for each size of the picture. */
const WAVES_VS = /* glsl */ `
  ${COMMON}
  uniform int uCols;                    // how many points there are to the right; the rows go away from the eye
  uniform vec2 uSides;                  // how far round the eye the sea goes
  uniform vec4 uWaves[${WAVES.length}]; // the wave's vector, its height, where it begins
  out vec3 vAt; out vec3 vOut; out vec2 vMore;
  void main() {
    float turn = mix(uSides.x, uSides.y, float(gl_VertexID % uCols) / float(uCols - 1)), r = .75 * pow(80., float(gl_VertexID / uCols) / ${(ROWS - 1).toFixed(1)});
    vec2 from = EYE.xy + r * vec2(sin(turn), cos(turn));
    vec3 at = vec3(from, 0.), a = vec3(1., 0., 0.), b = vec3(0., 1., 0.);
    float fold = 0.;
    // Quieter right before the eye, or it would look into a wall of water.
    float calmer = .3 + .7 * clamp((r - 1.2) / 2.2, 0., 1.);
    for (int i = 0; i < ${WAVES.length}; i++) {
      vec4 w = uWaves[i];
      float k = length(w.xy);
      vec2 d = w.xy / k;
      // What is finer than the rows can carry would only be noise.
      float high = w.z * calmer * clamp(6.2832 / k / (r * .06) - .6, 0., 1.);
      float th = dot(w.xy, from) + w.w, s = sin(th), c = cos(th), q = .40 * high;
      at += vec3(d * q * c, high * s);
      a -= vec3(d * d.x * q * k * s, -high * k * d.x * c);
      b -= vec3(d * d.y * q * k * s, -high * k * d.y * c);
      fold += q * k * s;
    }
    vAt = at; vOut = cross(a, b);
    vMore = vec2(${HIGH.toFixed(2)} * uUnit / r / ${STEP.toFixed(1)}, fold);
    gl_Position = vec4(0.);
  }
`;
const NOTHING_FS = 'out vec4 ink; void main() { ink = vec4(1.); }';

const SEA_VS = /* glsl */ `
  ${COMMON}
  layout(location = 0) in vec3 aAt; layout(location = 1) in vec3 aOut; layout(location = 2) in vec2 aMore; // its line, and how far it folds
  out vec3 vAt; out vec3 vOut; out vec2 vMore;
  void main() { vAt = aAt; vOut = aOut; vMore = aMore; gl_Position = seen(aAt); }
`;
const SEA_FS = /* glsl */ `
  ${COMMON}
  ${LINES}
  ${SHADE}
  in vec3 vAt; in vec3 vOut; in vec2 vMore;
  void main() {
    vec3 n = normalize(vOut), v = normalize(EYE - vAt), way = uLight - vAt, l = normalize(way);
    float near = 1. / (1. + dot(way, way) * .06);
    float lit = max(dot(n, l), 0.);
    float shade = lamp(vAt, .5);
    float shine = pow(max(dot(n, normalize(l + v)), 0.), 22.) * shade;
    float foam = smoothstep(.25, .7, vMore.y);
    float face = max(dot(n, v), 0.);
    float tone = .05 + .42 * lit * lit * near * shade + .75 * shine * near + foam * (.12 + .5 * near);
    // Where a wave turns away from the eye its lines end: so a dark edge stands between it and the next.
    tone *= smoothstep(.02, .22, face) * edges();
    draw(engrave(vMore.x, min(tone, .92)));
  }
`;

const SKY_VS = 'void main() { vec2 k = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(k * 2. - 1., .99999, 1.); }';
const SKY_FS = /* glsl */ `
  ${COMMON}
  ${LINES}
  void main() {
    vec2 px = gl_FragCoord.xy / uFine;
    float up = (px.y - uMiddle.y) / (uSize.y - uMiddle.y);
    // The air flows round the compass, as water flows round a stone.
    vec2 off = px - uMiddle - vec2(0., .0143 * uUnit);
    float round_ = .19 * uUnit, flow = off.y * (1. - round_ * round_ / max(dot(off, off), round_ * round_ * .5));
    vec2 q = vec2(px.x - uMiddle.x + 2300., flow) / 230.;
    float cloud = noise(q * vec2(1., 2.4) + 3.) * .65 + noise(q * vec2(2.1, 5.) + 9.) * .35;
    float far = length(px - moon());
    float tone = .16 * (1. - smoothstep(0., .55, up)) + .16 * smoothstep(.45, .85, cloud) + .5 * exp(-far / 70.);
    // The moon, which is the light.
    float disc = clamp((10.5 - far) * uFine + .5, 0., 1.);
    float lines = engrave((flow + (cloud - .5) * 34.) / ${(STEP * 1.15).toFixed(1)}, tone * edges() * smoothstep(14., 17., far));
    draw(max(lines, disc));
  }
`;

const STARS = 40;
const STAR_VS = /* glsl */ `
  ${COMMON}
  uniform vec3 uStars[${STARS}];
  flat out vec3 vStar;
  void main() {
    vStar = uStars[gl_InstanceID];
    vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
    gl_Position = vec4((vStar.xy + k * vStar.z * 3.6) / uSize * 2. - 1., .9999, 1.);
  }
`;
const STAR_FS = /* glsl */ `
  ${COMMON}
  ${LINES}
  flat in vec3 vStar;
  void main() {
    vec2 px = gl_FragCoord.xy / uFine, d = abs(px - vStar.xy);
    float r = vStar.z;
    // Four rays that end in a point, on a black of their own; and none where the moon is.
    float star = clamp(r * .34 * pow(max(0., 1. - d.x / (r * 2.6)), 2.) - d.y + .5, 0., 1.) * step(d.x, r * 2.4);
    star = max(star, clamp(r * .34 * pow(max(0., 1. - d.y / (r * 3.6)), 2.) - d.x + .5, 0., 1.) * step(d.y, r * 3.3));
    float seen_ = smoothstep(0., .3, edges()) * smoothstep(14., 40., length(vStar.xy - moon()));
    draw(star);
    ink.a = max(star, 1. - smoothstep(r * .9, r * 3., length(d))) * seen_;
  }
`;

/** Pyxis, the constellation, as it stands in the background's sky, and some others: places as shares of the sky, and how bright. */
const PYXIS: [number, number, number][] = [[130.9, -33.19, 3], [130.03, -35.31, 2.7], [132.63, -27.71, 2.7], [133.88, -27.68, 1.7], [137.49, -30.37, 1.6], [140.37, -25.97, 2], [137.01, -25.86, 2.1], [140.8, -28.83, 2], [129.93, -29.56, 1.8], [129.47, -26.26, 1.6]];

export class Engraving {
  private size: [number, number] = [0, 0];
  private middle: [number, number] = [0, 0];
  private unit = 1;
  private fine = 1;
  private faces = 0;
  private solid!: WebGLVertexArrayObject;
  private sea!: WebGLVertexArrayObject;
  private b!: Record<'sea' | 'order', WebGLBuffer>;
  private strip = 0;
  private cols = 0;
  private light = [new Spring(0, 9, 1, 0.05), new Spring(0, 9, 1, 0.05)];
  private shade!: { texture: WebGLTexture; frame: WebGLFramebuffer };
  /** Somebody is moving the light. */
  private held = false;
  private raf = 0;
  private last = 0;

  private constructor(readonly canvas: HTMLCanvasElement, private gl: WebGL2RenderingContext, private p: Record<'solid' | 'waves' | 'sea' | 'sky' | 'star' | 'shade', Program>) {}

  static async make(canvas: HTMLCanvasElement): Promise<Engraving | null> {
    // A browser that draws WebGL on the processor would crawl: it keeps the still picture.
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
    if (!gl) return null;
    const [solid, waves, sea, sky, star, shade] = await programs(gl, [[SOLID_VS, SOLID_FS], [WAVES_VS, NOTHING_FS, ['vAt', 'vOut', 'vMore']], [SEA_VS, SEA_FS], [SKY_VS, SKY_FS], [STAR_VS, STAR_FS], [SHADE_VS, NOTHING_FS]]);
    const e = new Engraving(canvas, gl, { solid, waves, sea, sky, star, shade });
    await e.build();
    return e;
  }

  private async build(): Promise<void> {
    const { gl } = this;
    // In short steps, so that the page never waits for it.
    await breath();
    const { points, faces } = compass();
    await breath();
    this.faces = faces.length;
    this.solid = gl.createVertexArray()!;
    gl.bindVertexArray(this.solid);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
    for (const [i, n, at] of [[0, 3, 0], [1, 3, 3], [2, 4, 6]]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, at * 4);
    }
    this.sea = gl.createVertexArray()!;
    this.b = { sea: gl.createBuffer()!, order: gl.createBuffer()! };
    this.shade = { texture: gl.createTexture()!, frame: gl.createFramebuffer()! };
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.shade.texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shade.texture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    await document.fonts.load('600 100px "PF Display"').catch(() => {});
    this.letters();
    await breath();
    this.measure();
    new ResizeObserver(() => this.measure()).observe(this.canvas);
    this.hands();
  }

  /** N, E, S and W beside each other. */
  private letters(): void {
    const { gl } = this;
    const c = Object.assign(document.createElement('canvas'), { width: 512, height: 128 });
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.fillStyle = '#fff';
    g.font = '600 125px "PF Display", Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    [...'NESW'].forEach((ch, i) => g.fillText(ch, i * 128 + 64, 107));
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  }

  private measure(): void {
    const { canvas, gl } = this;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const fine = Math.min(2, Math.max(1, devicePixelRatio || 1));
    if (!w || !h || (w === this.size[0] && h === this.size[1] && fine === this.fine)) return;
    this.fine = fine;
    canvas.width = Math.round(w * this.fine);
    canvas.height = Math.round(h * this.fine);
    this.size = [w, h];
    this.unit = h * 0.375 * AWAY;
    this.middle = [w * (w < 800 ? 0.5 : 0.64), h * 0.34];
    // The sea has a point for every three pixels of its width.
    const cols = Math.ceil(w / 3) + 8;
    if (cols !== this.cols) {
      this.cols = cols;
      // A strip of triangles for each row; the largest number ends one and begins the next.
      const index = new Uint32Array((ROWS - 1) * (cols * 2 + 1));
      for (let r = 0, i = 0; r < ROWS - 1; r++) {
        for (let a = r * cols; a < (r + 1) * cols; a++) (index[i++] = a), (index[i++] = a + cols);
        index[i++] = 0xffffffff;
      }
      this.strip = index.length;
      const { b } = this;
      gl.bindVertexArray(this.sea);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.sea);
      gl.bufferData(gl.ARRAY_BUFFER, cols * ROWS * 32, gl.STATIC_COPY);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.order);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
      for (const [i, n, at] of [[0, 3, 0], [1, 3, 12], [2, 2, 24]]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, at);
      }
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
    }
    this.swell();
    if (!this.held) this.rest().forEach((x, i) => this.light[i].jump(x));
    this.draw();
  }

  /** Works out where every point of the sea is, and keeps it. */
  private swell(): void {
    const { gl } = this;
    const { waves } = this.p;
    this.use(waves);
    gl.uniform2f(waves.u('uSides'), (-this.middle[0] - 40) / this.unit, (this.size[0] - this.middle[0] + 40) / this.unit);
    gl.uniform4fv(waves.u('uWaves[0]'), WAVES.flatMap(([long, high, way, phase]) => [(Math.cos(way) * 2 * Math.PI) / long, (Math.sin(way) * 2 * Math.PI) / long, high, phase]));
    gl.uniform1i(waves.u('uCols'), this.cols);
    gl.bindVertexArray(null);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, this.b.sea);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, this.cols * ROWS);
    gl.endTransformFeedback();
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    gl.disable(gl.RASTERIZER_DISCARD);
  }

  /** Where the light is when nobody moves it: to the upper left, where it comes from in the background, too. */
  private rest(): [number, number] {
    const [w, h] = this.size;
    return [this.middle[0] - Math.min(w * 0.28, h * 0.75), h * 0.8];
  }
  /** The light stands before the picture, right under the pointer. */
  private get lamp(): [number, number, number] {
    const [x, y] = this.light.map((s) => s.x);
    const turn = (x - this.middle[0]) / this.unit;
    const r = AWAY - 1.7;
    return [r * Math.sin(turn), -AWAY + r * Math.cos(turn), Math.max(0.3, HIGH + (r * (y - this.middle[1])) / this.unit)];
  }

  private hands(): void {
    const { canvas } = this;
    const to = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      if (calm()) return;
      this.held = true;
      this.light[0].goal = e.clientX - r.left;
      this.light[1].goal = r.bottom - e.clientY;
      this.wake();
    };
    canvas.addEventListener('pointermove', to);
    canvas.addEventListener('pointerdown', to);
    canvas.addEventListener('pointerleave', (e) => {
      // A finger that has gone leaves the light where it was.
      if (e.pointerType === 'touch') return;
      this.held = false;
      [this.light[0].goal, this.light[1].goal] = this.rest();
      this.wake();
    });
  }
  private wake(): void {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }
  private tick = (now: number): void => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const on = this.light.map((s) => s.step(dt)).some(Boolean);
    this.draw();
    this.raf = on ? requestAnimationFrame(this.tick) : 0;
  };

  private stars(): Float32Array {
    const h = this.size[1];
    const out = new Float32Array(STARS * 3);
    const [mx, my] = this.middle;
    // To the left of the moon, where a narrow picture does not reach.
    PYXIS.forEach(([ra, dec, size], i) => out.set([mx - h * 1.55 - (ra - 134.5) * 0.87 * h * 0.03, my + (h - my) * 0.56 + (dec + 29.5) * h * 0.03, 1.5 + size * 1.5], i * 3));
    let seed = 5;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = PYXIS.length; i < STARS; ) {
      const [x, y, r] = [(random() * 6.6 - 4) * h, 30 + random() * (h - my) * 0.75, 1.2 + random() ** 3 * 4];
      // Not among those of Pyxis.
      if (Math.abs(x + h * 1.55) > h * 0.3) out.set([mx + x, my + y, r], i++ * 3);
    }
    return out;
  }

  private use(q: Program): void {
    const { gl } = this;
    gl.useProgram(q.program);
    gl.uniform2f(q.u('uSize'), ...this.size);
    gl.uniform2f(q.u('uMiddle'), ...this.middle);
    gl.uniform1f(q.u('uUnit'), this.unit);
    gl.uniform1f(q.u('uFine'), this.fine);
  }
  draw(): void {
    const { gl, p } = this;
    if (!this.size[0]) return;
    const lamp = this.lamp;
    // First what the lamp sees of the compass.
    const from: Vec3 = [lamp[0], lamp[2], -lamp[1]];
    const sight = multiply(perspective(2.1, 1, 0.25, 9), lookAt(from, [0, 0.6, 0]).view);
    gl.enable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade.frame);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(p.shade.program);
    gl.uniformMatrix4fv(p.shade.u('uLamp'), false, sight);
    gl.bindVertexArray(this.solid);
    gl.drawElements(gl.TRIANGLES, this.faces, gl.UNSIGNED_INT, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const use = (q: Program) => {
      this.use(q);
      gl.uniform3f(q.u('uLight'), ...lamp);
      gl.uniform1i(q.u('uShade'), 1);
      gl.uniformMatrix4fv(q.u('uLamp'), false, sight);
    };
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    // The near before the far, so that what is hidden is not worked out: the sky comes last, and fills what is left.
    use(p.sea);
    gl.bindVertexArray(this.sea);
    gl.drawElements(gl.TRIANGLE_STRIP, this.strip, gl.UNSIGNED_INT, 0);
    use(p.solid);
    gl.bindVertexArray(this.solid);
    gl.uniform1f(p.solid.u('uHalo'), 2.6);
    gl.drawElements(gl.TRIANGLES, this.faces, gl.UNSIGNED_INT, 0);
    gl.uniform1f(p.solid.u('uHalo'), 0);
    gl.enable(gl.BLEND);
    gl.drawElements(gl.TRIANGLES, this.faces, gl.UNSIGNED_INT, 0);
    gl.disable(gl.BLEND);
    gl.depthMask(false);
    use(p.sky);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    use(p.star);
    gl.uniform3fv(p.star.u('uStars[0]'), this.stars());
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, STARS);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  }

  /** The light at a place of the picture, at once. */
  shine(x: number, y: number): void {
    this.light[0].jump(x);
    this.light[1].jump(this.size[1] - y);
    this.draw();
  }
  /** The picture as it is when nobody moves the light, for the file that stands in for it: see DEVELOPMENT.md. */
  still(): string {
    const [x, y] = this.rest();
    this.shine(x, this.size[1] - y);
    return this.canvas.toDataURL('image/png');
  }
}

export async function mountEngraving(canvas: HTMLCanvasElement): Promise<void> {
  const engraving = await Engraving.make(canvas).catch((e: Error) => (console.info('engraving: still picture instead,', e.message), null));
  const still = () => {
    canvas.closest('.foot')!.classList.add('is-still');
    canvas.replaceWith(document.querySelector<HTMLTemplateElement>('[data-engraving-still]')!.content.cloneNode(true));
  };
  if (engraving) {
    canvas.classList.add('is-drawn');
    canvas.addEventListener('webglcontextlost', still, { once: true });
  } else still();
  (window as unknown as { engraving?: Engraving | null }).engraving = engraving;
}
