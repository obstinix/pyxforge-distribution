// The picture behind every page, drawn with characters: a ship's compass, half sunk in a heavy sea
// (scripts/art). Two steps. The first works out one small picture with a pixel for every cell: which
// character stands there, how bright it is, and whether it is turned inside out. The second draws the
// characters. All that moves (the water, the card of the compass, the light that follows the pointer) is in
// the first step, so it costs next to nothing.
import facts from '../assets/art/compass.json';
import tall from '../assets/art/compass-tall.webp?url';
import tallCard from '../assets/art/compass-tall-card.webp?url';
import tallParts from '../assets/art/compass-tall-parts.webp?url';
import wide from '../assets/art/compass-wide.webp?url';
import wideCard from '../assets/art/compass-wide-card.webp?url';
import wideParts from '../assets/art/compass-wide-parts.webp?url';
import { programs, type Program } from '../gl/gl';
import { calm } from './env';
import { Writing, type Room } from './writing';

/** The size of a character's cell, in CSS pixels. */
const CELL: [number, number] = [9, 16];
/** Characters that are chosen by their shape, and those that are chosen by how much ink they have. */
const SHAPES = ' .\'`,:;-_~=+*^"/\\()<>[]{}ivxzcosnuXYZVLJ7OT0#%&8@$MWH';
const RAMP = ' .:-~=+*xo%#&@';
/** And everything that can be typed: the huge letters are filled with their own text. */
const TYPED = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).join('');
const ALL = SHAPES + RAMP + TYPED;
/** How far the light reaches, how far it turns the characters inside out, and how long it stays. */
const REACH = 160;
const CORE = 60;
const FADE = 700;
/** How long the light of a tap stays before it fades. */
const HOLD = 320;
const TRAIL = 22;
/** Words that lie on the picture itself: no light goes under them. */
const WORDS = 6;
const RING = 1300;
/** Ripples: how many at once, how fast they go in pixels a second, how long they last, how far they push. */
const WAVES = 8;
const SPEED = 640;
const LAST = 1600;
const PUSH = 28;
/** The longest text that fills the letters. */
const FILL = 48;

/** A part of the picture: its middle as shares of the picture, and how far it goes as a share of its height. */
export type Region = [u: number, v: number, r: number];

const VS = 'void main() { vec2 k = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(k * 2. - 1., 0., 1.); }';

const CELLS_FS = /* glsl */ `
  uniform sampler2D uPic; uniform sampler2D uParts; uniform sampler2D uCard;
  uniform vec2 uGrid;         // how many cells there are
  uniform vec2 uCell;         // the size of one, in CSS pixels
  uniform vec3 uPlace;        // where the picture's corner is, and how much larger than itself it is shown
  uniform vec2 uSize;         // the picture's size
  uniform vec2 uMiddle; uniform vec4 uAxes; uniform float uTurn; // the compass card: its middle, its east and north, its heading
  uniform float uTime;
  uniform vec3 uTrail[${TRAIL}]; uniform int uLong;  // where the pointer was: x, y, and what is left of the light
  uniform vec3 uRing;         // a press: x, y, and seconds since
  uniform vec4 uGlow;         // a part of the picture that is lit: x, y, how far, how much
  uniform vec4 uTone;         // the darkest and the brightest at rest, and in the light
  uniform float uInvert;
  uniform vec4 uWords[${WORDS}]; // boxes in which it stays dark: left, top, right, bottom
  uniform sampler2D uWord;    // huge letters: six points for each cell, how much a letter covers and how much the cursor
  uniform int uText[${FILL}]; uniform int uTextLong; uniform bool uSolid; // what the letters are filled with, or nothing
  uniform vec4 uWaves[${WAVES}]; // ripples: x, y, how far they have come, how strong they are
  uniform vec3 uLeft[${SHAPES.length}]; uniform vec3 uRight[${SHAPES.length}];
  uniform float uInk[${RAMP.length}];
  out vec4 cell;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float sea; float metal; vec2 slide; float lod;
  float at(vec2 px) {
    vec2 uv = (px - uPlace.xy) / (uSize * uPlace.z);
    // The card turns under the glass. What is not under water is taken from the card itself.
    vec2 d = uv - uMiddle;
    vec2 k = vec2(d.x * uAxes.w - d.y * uAxes.z, d.y * uAxes.x - d.x * uAxes.y) / (uAxes.x * uAxes.w - uAxes.y * uAxes.z);
    float r = length(k);
    if (metal > .5 && r < .985) {
      float c = cos(uTurn), s = sin(uTurn);
      k = vec2(k.x * c - k.y * s, k.x * s + k.y * c);
      return textureLod(uCard, vec2(k.x, -k.y) * .5 + .5, max(0., lod - .6)).r;
    }
    return textureLod(uPic, uv + slide, lod).r;
  }
  void main() {
    vec2 id = vec2(gl_FragCoord.x - .5, uGrid.y - .5 - gl_FragCoord.y);
    vec2 px = id * uCell, mid = px + uCell * .5;
    // ---- ripples: they push everything they pass a little, there and back
    vec2 push = vec2(0.); float crest = 0.;
    for (int i = 0; i < ${WAVES}; i++) {
      vec4 w = uWaves[i];
      if (w.w <= 0.) continue;
      vec2 d = mid - w.xy;
      float far = max(1., length(d)), s = far - w.z, k = exp(-s * s * .00022) * w.w;
      push += d / far * cos(s * .042) * k;
      crest = max(crest, k);
    }
    px -= push * ${PUSH.toFixed(1)}; mid -= push * ${PUSH.toFixed(1)};
    vec2 uv = (mid - uPlace.xy) / (uSize * uPlace.z);
    float part = texture(uParts, uv).r;
    sea = smoothstep(.62, .92, part); metal = step(.25, part) * step(part, .75);
    float r = hash(id);
    // The swell: near water moves more than far water.
    float near = sea * (.0022 + .011 * smoothstep(.5, 1., uv.y));
    slide = vec2(cos(uv.x * 19. - uTime * .55 + uv.y * 11.), sin(uv.x * 23. - uTime * .62 + uv.y * 9.)) * near;
    lod = max(0., log2(uCell.x * .5 / uPlace.z));
    // ---- light: along the way the pointer came, fading and narrowing behind it
    float lit = 0., core = 0.;
    for (int i = 0; i < uLong; i++) {
      vec3 p = uTrail[i], q = uTrail[max(0, i - 1)];
      vec2 way = q.xy - p.xy;
      float t = clamp(dot(mid - p.xy, way) / max(1., dot(way, way)), 0., 1.), left = mix(p.z, q.z, t), d = distance(mid, p.xy + way * t);
      lit = max(lit, (1. - smoothstep(${CORE}. * .9, ${REACH + 15}., d)) * left);
      core = max(core, step(d, ${CORE}. * left * left * left));
    }
    if (uRing.z >= 0.) {
      float t = uRing.z / ${(RING / 1000).toFixed(2)}, out_ = 1. - (1. - t) * (1. - t), d = distance(mid, uRing.xy) - out_ * 620.;
      lit = max(lit, (1. - smoothstep(0., 64., abs(d))) * (1. - t));
      core = max(core, step(abs(d), 9.) * step(t, .55));
    }
    lit = max(lit, uGlow.w * (1. - smoothstep(uGlow.z * .35, uGlow.z, distance(mid, uGlow.xy))));
    lit = max(lit, min(1., crest * 1.3));
    float under = 1.;
    for (int i = 0; i < ${WORDS}; i++) {
      vec4 w = uWords[i];
      float off = length(max(max(w.xy - mid, mid - w.zw), 0.));
      if (w.z > w.x) { lit *= smoothstep(4., 44., off); core *= step(16., off); under = min(under, .3 + .7 * smoothstep(0., 26., off)); }
    }
    vec3 a, b;
    for (int j = 0; j < 3; j++) {
      float y = px.y + uCell.y * (float(j) + .5) / 3.;
      a[j] = at(vec2(px.x + uCell.x * .25, y));
      b[j] = at(vec2(px.x + uCell.x * .75, y));
    }
    // In the light more can be seen in the dark parts, too.
    a = mix(a, pow(a, vec3(.6)), lit);
    b = mix(b, pow(b, vec3(.6)), lit);
    float top = max(max(max(a.x, a.y), a.z), max(max(b.x, b.y), b.z)), low = min(min(min(a.x, a.y), a.z), min(min(b.x, b.y), b.z));
    float tone = dot(a + b, vec3(1. / 6.));
    // Water glints, stars twinkle.
    float shine = 1. + sea * .22 * sin(uv.x * 41. + uTime * .8 + 5. * sin(uv.y * 27. - uTime * .3)) + (1. - step(.1, part)) * .5 * sin(uTime * (.5 + r) + r * 40.);
    int best = 0; float least = 9.; bool shape = top - low >= .16 * (.35 + .65 * top);
    if (shape) {
      // A cell with an edge in it takes the character that is shaped like it; the contrast in it is raised first.
      vec3 ka = pow(a / (top + 1e-4), vec3(2.2)) * pow(top, .9), kb = pow(b / (top + 1e-4), vec3(2.2)) * pow(top, .9);
      for (int i = 0; i < ${SHAPES.length}; i++) {
        vec3 da = ka - uLeft[i], db = kb - uRight[i];
        float d = dot(da, da) + dot(db, db);
        if (d < least) { least = d; best = i; }
      }
    } else {
      float t = clamp(tone + (r - .5) * .05 * step(.03, tone), 0., 1.);
      for (int i = 0; i < ${RAMP.length}; i++) {
        float d = abs(t - uInk[i]);
        if (d < least) { least = d; best = i + ${SHAPES.length}; }
      }
    }
    float strong = clamp((top * .6 + tone * .4) * shine, 0., 1.);
    float bright = mix(uTone.x + (uTone.y - uTone.x) * strong, uTone.z + (uTone.w - uTone.z) * strong, lit) * under;
    core *= uInvert;
    float ink = 1.;
    // ---- the huge letters
    vec3 la, lb; float caret = 0.;
    vec2 whole = uGrid * uCell;
    for (int j = 0; j < 3; j++) {
      float y = px.y + uCell.y * (float(j) + .5) / 3.;
      vec2 l = texture(uWord, vec2(px.x + uCell.x * .25, y) / whole).rg, m = texture(uWord, vec2(px.x + uCell.x * .75, y) / whole).rg;
      la[j] = l.r; lb[j] = m.r; caret += (l.g + m.g) / 6.;
    }
    float full = dot(la + lb, vec3(1. / 6.));
    int fill = uText[int(mod(id.x + id.y * 5., float(max(1, uTextLong))))];
    if (caret > .5) { best = fill; bright = 1.; core = 1. - core; ink = 0.; }
    else if (full > .1) {
      // Inside, a letter is a page of its own text, turned inside out. On its edge a character fills just what
      // the letter leaves free, or covers just what little there is of it.
      bool most_ = full > .5;
      if (full > .96) best = uSolid ? 0 : fill;
      else {
        vec3 ka = most_ ? 1. - la : la, kb = most_ ? 1. - lb : lb;
        least = 9.;
        for (int i = 0; i < ${SHAPES.length}; i++) {
          vec3 da = ka - uLeft[i], db = kb - uRight[i];
          float d = dot(da, da) + dot(db, db);
          if (d < least) { least = d; best = i; }
        }
      }
      bright = 1.;
      core = most_ ? 1. - core : core;
    }
    if (core > .5) bright = 1.;
    cell = vec4(float(best) / 255., bright, core, ink);
  }`;

const DRAW_FS = /* glsl */ `
  uniform sampler2D uCells; uniform sampler2D uAtlas; uniform ivec2 uPx; uniform ivec2 uAll;
  out vec4 color;
  void main() {
    ivec2 p = ivec2(int(gl_FragCoord.x), uAll.y - 1 - int(gl_FragCoord.y)), c = p / uPx, i = p - c * uPx;
    vec4 k = texelFetch(uCells, ivec2(c.x, textureSize(uCells, 0).y - 1 - c.y), 0);
    float ink = texelFetch(uAtlas, ivec2(int(k.r * 255. + .5) * uPx.x + i.x, i.y), 0).r;
    color = vec4(mix(vec3(.925, .373, .455), vec3(.914, .882, .827), k.a) * mix(ink, 1. - ink, k.b) * k.g, 1.);
  }`;

interface Picture {
  pic: WebGLTexture;
  parts: WebGLTexture;
  card: WebGLTexture;
  about: (typeof facts)['wide'];
}

export class Ascii {
  private w = 0;
  private h = 0;
  /** Canvas pixels in a CSS pixel, and the size of a cell in canvas pixels. */
  private ratio = 1;
  private px: [number, number] = [9, 16];
  private cells: WebGLTexture | null = null;
  private frame: WebGLFramebuffer;
  private atlas: WebGLTexture | null = null;
  private shapes: { left: Float32Array; right: Float32Array; ink: Float32Array } | null = null;
  private place: [number, number, number] = [0, 0, 1];
  private trail: { x: number; y: number; at: number; stays: boolean }[] = [];
  private ring: { x: number; y: number; at: number } | null = null;
  private region: Region | null = null;
  private glow = 0;
  private loud = 0;
  /** The compass card: its heading and how fast it turns; and where it is to point. */
  private heading = 0;
  private spin = 0;
  private aim: { x: number; y: number } | null = null;
  private last = 0;
  private timer = 0;
  private raf = 0;
  private begun = performance.now();
  private writing = new Writing(['600', '"PF Display"'], calm);
  private word: WebGLTexture | null = null;
  private waves: { x: number; y: number; at: number }[] = [];
  private slow = 0;
  private limit = 1.5;

  static async make(canvas: HTMLCanvasElement): Promise<Ascii | null> {
    // A browser that draws WebGL on the processor would crawl: it keeps the still picture.
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
    if (!gl) return null;
    const [[cells, draw]] = await Promise.all([programs(gl, [[VS, CELLS_FS], [VS, DRAW_FS]]), document.fonts.load('500 14px "PF Source"'), document.fonts.load('600 14px "PF Display"')]);
    const a = new Ascii(canvas, gl, cells, draw);
    await a.resize();
    return a;
  }

  private pictures: Partial<Record<'wide' | 'tall', Promise<Picture>>> = {};
  private now: Picture | null = null;

  private constructor(readonly canvas: HTMLCanvasElement, private gl: WebGL2RenderingContext, private first: Program, private second: Program) {
    this.frame = gl.createFramebuffer()!;
    new ResizeObserver(() => void this.resize()).observe(canvas);
    document.addEventListener('visibilitychange', () => this.wake());
    addEventListener('scroll', () => (calm() ? this.draw(performance.now()) : this.wake()), { passive: true });
    if (calm()) return;
    addEventListener('pointermove', (e) => e.pointerType !== 'touch' && this.point(e.clientX, e.clientY), { passive: true });
    document.documentElement.addEventListener('pointerleave', () => {
      for (const t of this.trail) t.stays = false;
      this.wake();
    });
    // Who works in a window of the desk does not press on the picture.
    addEventListener('pointerdown', (e) => (e.target as Element).closest?.('.win') || this.press(e.clientX, e.clientY, e.pointerType === 'touch'), { passive: true });
  }

  // ---- what happens to it -------------------------------------------------------------------------

  /** The pointer is here: the light goes with it, and the compass points at it. */
  point(x: number, y: number): void {
    const now = performance.now();
    const t = this.trail;
    if (t[0]) t[0].stays = false;
    // Several moves within a cell are one.
    if (t.length > 1 && Math.hypot(t[1].x - x, t[1].y - y) < 9 && now - t[1].at < 60) t[0] = { x, y, at: now, stays: true };
    else t.unshift({ x, y, at: now, stays: true });
    if (t.length > TRAIL) t.length = TRAIL;
    this.aim = { x, y };
    this.wake();
  }

  /** A press sends a ring out. A tap also lights the place: it stays lit for a moment, then fades like the rest. */
  press(x: number, y: number, tap = false): void {
    const at = performance.now();
    this.ring = { x, y, at };
    if (tap) {
      this.trail = [{ x, y, at: at + HOLD, stays: false }];
      this.aim = { x, y };
    }
    this.wake();
  }

  /** Lights a part of the picture, or lets it go dark. */
  light(region: Region | null): void {
    if (region) this.region = region;
    this.glowing = !!region;
    this.wake();
  }
  private glowing = false;

  /** Writes a text over the picture in huge letters, with the cursor behind it; without a room it dissolves. */
  write(text: string, room: Room | null): void {
    this.writing.write(text.replace(/[^\x20-\x7e]/g, ' '), room);
    if (calm()) {
      this.loud = room ? 1 : 0;
      this.draw(performance.now());
    } else this.wake();
  }

  /** A ripple goes out from a place and pushes what it passes. */
  wave(x: number, y: number): void {
    if (calm()) return;
    this.waves.push({ x, y, at: performance.now() });
    if (this.waves.length > WAVES) this.waves.shift();
    this.wake();
  }

  // ---- size ---------------------------------------------------------------------------------------

  async resize(): Promise<void> {
    const { gl, canvas } = this;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (!w || !h) return;
    const shape = w / h < 0.82 ? 'tall' : 'wide';
    const picture = await (this.pictures[shape] ??= this.load(shape));
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) return this.resize();
    this.now = picture;
    [this.w, this.h] = [w, h];
    // On a phone the cells are smaller, or the compass would be a few letters wide.
    const [cw, ch] = w < 600 ? [CELL[0] * 0.78, CELL[1] * 0.78] : CELL;
    const ratio = Math.min(this.limit, devicePixelRatio || 1);
    const px: [number, number] = [Math.max(5, Math.round(cw * ratio)), Math.max(9, Math.round(ch * ratio))];
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    if (!this.atlas || px[0] !== this.px[0] || px[1] !== this.px[1]) this.letters(px);
    this.px = px;
    this.ratio = ratio;
    const [cols, rows] = [Math.ceil(canvas.width / px[0]), Math.ceil(canvas.height / px[1])];
    if (this.cells) gl.deleteTexture(this.cells);
    this.cells = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.cells);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, cols, rows);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.cells, 0);
    if (this.word) gl.deleteTexture(this.word);
    this.word = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D, this.word);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG8, cols * 2, rows * 3);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    this.writing.grid(cols, rows, [px[0] / ratio, px[1] / ratio]);
    this.writing.fresh = true;
    this.lay();
    this.draw(performance.now());
    canvas.classList.add('is-drawn');
    this.wake();
  }

  /** Lays the picture over the window, whole, with the compass behind whatever the page puts before it. */
  private lay(): void {
    const { size, middle } = this.now!.about;
    const [w, h] = [this.w, this.h];
    const anchor = document.querySelector<HTMLElement>('[data-anchor]')?.getBoundingClientRect();
    const tall = this.now!.about === facts.tall;
    const [x, y] = anchor?.width ? [anchor.left + anchor.width / 2, anchor.top + scrollY + anchor.height / 2] : [w * (tall ? 0.5 : 0.72), h * (tall ? 0.25 : 0.5)];
    const [u, v] = middle;
    const k = Math.max(w / size[0], h / size[1], x / (u * size[0]), (w - x) / ((1 - u) * size[0]), y / (v * size[1]), (h - y) / ((1 - v) * size[1]));
    this.place = [x - u * size[0] * k, y - v * size[1] * k, k];
  }

  private async load(shape: 'wide' | 'tall'): Promise<Picture> {
    const [pic, parts, card] = await Promise.all((shape === 'wide' ? [wide, wideParts, wideCard] : [tall, tallParts, tallCard]).map((url) => this.texture(url)));
    return { pic, parts, card, about: facts[shape] };
  }

  private async texture(url: string): Promise<WebGLTexture> {
    const { gl } = this;
    const img = new Image();
    img.src = url;
    await img.decode();
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    return t;
  }

  /** Draws the characters at exactly the size they are shown at, and measures the shape of each. */
  private letters([w, h]: [number, number]): void {
    const { gl } = this;
    const paint = (cw: number, ch: number, text: string) => {
      const c = document.createElement('canvas');
      c.width = cw * text.length;
      c.height = ch;
      const g = c.getContext('2d', { alpha: false, willReadFrequently: true })!;
      g.font = `560 ${ch * 0.86}px "PF Source", monospace`;
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.fillStyle = '#fff';
      [...text].forEach((s, i) => {
        g.save();
        g.beginPath();
        g.rect(i * cw, 0, cw, ch);
        g.clip();
        g.fillText(s, (i + 0.5) * cw, ch * 0.77);
        g.restore();
      });
      return c;
    };
    if (this.atlas) gl.deleteTexture(this.atlas);
    this.atlas = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, paint(w, h, ALL));
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
    if (this.shapes) return;
    // Six parts of a cell, two across and three down: how much of each a character covers.
    const [cw, ch] = [36, 63];
    const c = paint(cw, ch, SHAPES + RAMP);
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, ch).data;
    const cover = [...(SHAPES + RAMP)].map((_, i) => {
      const six = [0, 0, 0, 0, 0, 0];
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) six[Math.floor((y * 3) / ch) + (x * 2 < cw ? 0 : 3)] += data[(y * c.width + i * cw + x) * 4];
      return six;
    });
    const shapes = cover.slice(0, SHAPES.length);
    const most = [0, 1, 2, 3, 4, 5].map((k) => Math.max(...shapes.map((s) => s[k])));
    const ink = cover.slice(SHAPES.length).map((s) => s.reduce((a, b) => a + b));
    this.shapes = {
      left: new Float32Array(shapes.flatMap((s) => [0, 1, 2].map((k) => s[k] / most[k]))),
      right: new Float32Array(shapes.flatMap((s) => [3, 4, 5].map((k) => s[k] / most[k]))),
      ink: new Float32Array(ink.map((v) => v / Math.max(...ink))),
    };
  }

  // ---- drawing ------------------------------------------------------------------------------------

  /** Draws on: smoothly while something answers the visitor, a few times a second while only the sea moves. */
  wake(): void {
    if (calm() || this.raf || document.hidden || !this.now) return;
    clearTimeout(this.timer);
    this.timer = 0;
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    this.raf = 0;
    if (document.hidden) return;
    const gone = now - this.last;
    // No screen needs more than 120 pictures a second of this.
    if (gone < 7) return void (this.raf = requestAnimationFrame(this.tick));
    const dt = Math.min(0.05, gone / 1000);
    this.last = now;
    this.trail = this.trail.filter((t) => t.stays || now - t.at < FADE);
    if (this.ring && now - this.ring.at > RING) this.ring = null;
    this.waves = this.waves.filter((w) => now - w.at < LAST);
    const writing = this.writing.step(dt);
    this.glow += ((this.glowing ? 1 : 0) - this.glow) * (1 - Math.exp(-dt * 9));
    this.loud += ((this.writing.here ? 1 : 0) - this.loud) * (1 - Math.exp(-dt * 8));
    const turning = this.turn(dt, now);
    this.draw(now);
    const busy = writing || Math.abs(this.loud - (this.writing.here ? 1 : 0)) > 0.01 || this.waves.length || this.trail.some((t) => !t.stays) || this.ring || turning || Math.abs(this.glow - (this.glowing ? 1 : 0)) > 0.01;
    if (busy) {
      this.govern(gone);
      this.raf = requestAnimationFrame(this.tick);
    } else this.timer = window.setTimeout(() => this.wake(), 70);
  };

  /** The card swings as a real one does: slowly, past where it points, and back. */
  private turn(dt: number, now: number): boolean {
    const { east, north, middle, size } = this.now!.about;
    let goal = 0.05 * Math.sin(now / 2300) + 0.03 * Math.sin(now / 1370);
    if (this.aim) {
      const [x, y] = [(this.aim.x - this.place[0]) / (size[0] * this.place[2]) - middle[0], (this.aim.y - this.place[1]) / (size[1] * this.place[2]) - middle[1]];
      const det = east[0] * north[1] - east[1] * north[0];
      const [e, n] = [(x * north[1] - y * north[0]) / det, (y * east[0] - x * east[1]) / det];
      goal += Math.atan2(e, n);
    }
    const off = Math.atan2(Math.sin(goal - this.heading), Math.cos(goal - this.heading));
    this.spin += (off * 9 - this.spin * 2.1) * dt;
    this.heading += this.spin * dt;
    return !!this.aim && (Math.abs(off) > 0.12 || Math.abs(this.spin) > 0.12);
  }

  /** On a slow computer: fewer pixels. */
  private govern(ms: number): void {
    if (ms > 200) return;
    this.slow = Math.max(0, this.slow + (ms > 24 ? 1 : -0.5));
    if (this.slow < 40 || this.limit <= 0.75) return;
    this.slow = 0;
    this.limit = this.limit > 1 ? 1 : 0.75;
    void this.resize();
  }

  draw(now: number): void {
    const { gl, first, second, shapes, now: picture } = this;
    if (!picture || !shapes || !this.cells) return;
    const quiet = document.body.dataset.art === 'quiet';
    const [cw, ch] = [this.px[0] / this.ratio, this.px[1] / this.ratio];
    const { size, middle, east, north } = picture.about;
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    const [cols, rows] = [Math.ceil(this.canvas.width / this.px[0]), Math.ceil(this.canvas.height / this.px[1])];
    gl.viewport(0, 0, cols, rows);
    gl.useProgram(first.program);
    [picture.pic, picture.parts, picture.card].forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
    });
    const u = first.u;
    gl.uniform1i(u('uPic'), 0);
    gl.uniform1i(u('uParts'), 1);
    gl.uniform1i(u('uCard'), 2);
    gl.uniform2f(u('uGrid'), cols, rows);
    gl.uniform2f(u('uCell'), cw, ch);
    gl.uniform3f(u('uPlace'), ...this.place);
    gl.uniform2f(u('uSize'), size[0], size[1]);
    gl.uniform2f(u('uMiddle'), middle[0], middle[1]);
    gl.uniform4f(u('uAxes'), east[0], east[1], north[0], north[1]);
    gl.uniform1f(u('uTurn'), this.heading);
    gl.uniform1f(u('uTime'), calm() ? 0 : (now - this.begun) / 1000);
    const trail = new Float32Array(TRAIL * 3);
    this.trail.forEach((t, i) => trail.set([t.x, t.y, t.stays ? 1 : Math.min(1, Math.max(0, 1 - (now - t.at) / FADE))], i * 3));
    gl.uniform3fv(u('uTrail'), trail);
    gl.uniform1i(u('uLong'), this.trail.length);
    gl.uniform3f(u('uRing'), this.ring?.x ?? 0, this.ring?.y ?? 0, this.ring ? (now - this.ring.at) / 1000 : -1);
    const [gu, gv, gr] = this.region ?? [0, 0, 0];
    gl.uniform4f(u('uGlow'), this.place[0] + gu * size[0] * this.place[2], this.place[1] + gv * size[1] * this.place[2], Math.max(1, gr * size[1] * this.place[2]), this.glow);
    // Behind long texts it is hardly there, and its light is only a hint.
    // Somebody who searches does not read: then every page has the whole picture.
    const loud = quiet ? this.loud : 1;
    const tone = [0.035, 0.1, 0.1, 0.24].map((v, i) => v + ([0.12, 0.35, 0.42, 1][i] - v) * loud);
    gl.uniform4f(u('uTone'), tone[0], tone[1], tone[2], tone[3]);
    gl.uniform1f(u('uInvert'), loud > 0.5 ? 1 : 0);
    const words = new Float32Array(WORDS * 4);
    this.words.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      if (r.width) words.set([r.left, r.top, r.right, r.bottom], i * 4);
    });
    gl.uniform4fv(u('uWords'), words);
    const { writing } = this;
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D, this.word);
    if (writing.fresh) {
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, writing.size[0], writing.size[1], gl.RG, gl.UNSIGNED_BYTE, writing.data);
      writing.fresh = false;
    }
    gl.uniform1i(u('uWord'), 6);
    const fill = [...`${writing.text.trim() || 'type to search'} `].slice(0, FILL);
    gl.uniform1iv(u('uText'), new Int32Array(FILL).map((_, i) => (fill[i] && fill[i] !== ' ' ? SHAPES.length + RAMP.length + fill[i].charCodeAt(0) - 33 : 0)));
    gl.uniform1i(u('uTextLong'), fill.length);
    gl.uniform1i(u('uSolid'), writing.high < 10 ? 1 : 0);
    const waves = new Float32Array(WAVES * 4);
    this.waves.forEach((w, i) => {
      const s = (now - w.at) / 1000;
      waves.set([w.x, w.y, s * SPEED, Math.exp(-s * 1.5) * Math.min(1, s * 14)], i * 4);
    });
    gl.uniform4fv(u('uWaves'), waves);
    gl.uniform3fv(u('uLeft'), shapes.left);
    gl.uniform3fv(u('uRight'), shapes.right);
    gl.uniform1fv(u('uInk'), shapes.ink);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(second.program);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.cells);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.uniform1i(second.u('uCells'), 3);
    gl.uniform1i(second.u('uAtlas'), 4);
    gl.uniform2i(second.u('uPx'), ...this.px);
    gl.uniform2i(second.u('uAll'), this.canvas.width, this.canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.over();
  }

  /** The strip under the bar once more, over the page, while the page is scrolled. */
  private over(): void {
    const c = this.top;
    if (!c || scrollY <= 8) return;
    const [w, h] = [this.canvas.width, Math.round(c.clientHeight * this.ratio)];
    if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h];
    c.getContext('2d', { alpha: false })!.drawImage(this.canvas, 0, 0, w, h, 0, 0, w, h);
  }
  private top = document.querySelector<HTMLCanvasElement>('canvas.art-top');
  private words = [...document.querySelectorAll<HTMLElement>('[data-on-art]')].slice(0, WORDS);

  /** The picture as it is now, for the files that stand in where it cannot be drawn: see DEVELOPMENT.md. */
  still(): string {
    // Without the dark under this page's words: the picture is for every page.
    const { words } = this;
    this.words = [];
    this.draw(performance.now());
    this.words = words;
    return this.canvas.toDataURL('image/png');
  }
}

/** The one picture of the page, once it is there. */
export let ascii: Ascii | null = null;

export async function mountAscii(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('canvas.art');
  if (!canvas) return;
  // The words first: a browser that has just been started takes a moment to find its graphics card.
  await new Promise((r) => (document.hidden ? setTimeout(r) : requestAnimationFrame(() => setTimeout(r))));
  ascii = await Ascii.make(canvas).catch((e: Error) => (console.info('art: still picture instead,', e.message), null));
  if (!ascii) document.body.prepend(document.querySelector<HTMLTemplateElement>('[data-art-still]')!.content.cloneNode(true));
  (window as unknown as { ascii?: Ascii | null }).ascii = ascii;
}
