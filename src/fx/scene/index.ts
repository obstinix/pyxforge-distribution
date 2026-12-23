// The 3D block diagram. It shows how PyxForge's work is stacked: the source on top, the build under
// it, the machine that boots it, and the registers at the bottom. Scrolling lifts the beds away one
// after the other, the pointer draws core samples out of the ground, dragging turns the block. In
// Bedrock the same block is seen through crossed polarisers: its crystals change colour as it turns.
import {
  Color,
  CanvasTexture,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  LinearMipmapLinearFilter,
  Mesh,
  MeshDepthMaterial,
  MeshLambertMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  RGBADepthPacking,
  Scene,
  ShadowMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { BED_COLORS, type ThemeName } from '../../lib/beds';
import { glyphAtlas } from '../atlas';
import { calm, themeNow } from '../theme';
import type { Capturable } from '../shatter/snapshot';
import { blockGeometry } from './block';

const MOVE = /* glsl */ `
  attribute vec4 aCell;
  uniform vec4 uLift; uniform vec3 uCore; uniform float uRise;
  varying vec4 vCell; varying vec2 vPrint; varying vec3 vFace;
  float cellMove() {
    int k = int(aCell.w + .5);
    float up = k == 0 ? uLift.x : k == 1 ? uLift.y : k == 2 ? uLift.z : uLift.w;
    // Beds leave column by column, from the front edge back.
    float order = clamp(up * 1.6 - (aCell.z * .35 + (aCell.y + 3.2) / 6.4 * .25), 0., 1.);
    float y = order * order * (3. - 2. * order) * 11.;
    float d = distance(aCell.xy, uCore.xy);
    y += uCore.z * exp(-d * d * 2.6) * (1.7 + aCell.z * 1.5);
    float settle = clamp(uRise * 1.9 - aCell.z * .5 - (3. - aCell.w) * .13, 0., 1.);
    y += pow(1. - settle, 3.) * (2.2 + aCell.z * 2.);
    return y;
  }`;

const COLOR = /* glsl */ `
  uniform vec3 uBeds[4]; uniform vec3 uInk; uniform sampler2D uAtlas; uniform float uDeep; uniform float uStage;
  varying vec4 vCell; varying vec2 vPrint; varying vec3 vFace;
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  // Interference colour of a crystal between crossed polarisers, by path difference in nm.
  vec3 interference(float gamma) {
    vec3 s = sin(3.14159 * gamma / vec3(650., 540., 450.));
    return s * s;
  }`;

const PRINT = /* glsl */ `
  int bed = int(vCell.w + .5);
  vec3 base = uBeds[bed];
  vec2 grid = vPrint * vec2(6.2, 5.2);
  bool side = abs(vFace.y) < .5;
  if (side) grid.y = vPrint.y * 5.2;
  float turn = vCell.z * 6.2831;
  if (uDeep > .5) { // characters lie along each crystal's own grain
    float c = cos(turn), s = sin(turn);
    grid = mat2(c, -s, s, c) * grid;
  }
  vec2 id = floor(grid);
  float pick = floor(h2(id + float(bed) * 7.) * 4.);
  vec2 f = fract(grid);
  vec2 auv = vec2((pick + f.x) / 4., 1. - (float(bed) + 1. - f.y) / 4.);
  float glyph = textureGrad(uAtlas, auv, dFdx(grid) * vec2(.25, 0.), dFdy(grid) * vec2(0., .25)).a;
  vec3 paint;
  if (uDeep > .5) {
    float theta = turn * .5 + float(bed) * .9;
    float ext = sin(2. * (theta - uStage));
    float gamma = 330. + 760. * fract(vCell.z * 3.7 + float(bed) * .23) + (side ? 90. : 0.) + 40. * sin(vPrint.x * 2. + vPrint.y);
    ext = .2 + .8 * ext * ext;
    // Each bed keeps its own colour; the crystals in it swing around that.
    paint = mix(base * base * .55 + base * .45, interference(gamma), .3) * ext;
    paint = mix(paint, paint * 1.7 + .08, glyph * .75);
  } else {
    float tint = .94 + .1 * vCell.z;
    paint = base * tint;
    paint = mix(paint, uInk, glyph * (side ? .5 : .34));
  }
  diffuseColor.rgb = paint;`;

export interface BlockScene {
  /** 0 = the whole block, 1–3 = that many beds lifted away. */
  setDepth(d: number): void;
  destroy(): void;
}

export async function createScene(canvas: HTMLCanvasElement, box: HTMLElement): Promise<BlockScene> {
  const still = calm();
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const camera = new PerspectiveCamera(24, 1, 1, 80);

  const atlas = new CanvasTexture(await glyphAtlas(128, 128, 92));
  atlas.minFilter = LinearMipmapLinearFilter;
  atlas.anisotropy = 8;
  const uniforms = {
    uLift: { value: new Vector4() },
    uCore: { value: new Vector3(0, 0, 0) },
    uRise: { value: still ? 1 : 0 },
    uBeds: { value: BED_COLORS.surface.map((c) => new Color(c)) },
    uInk: { value: new Color('#0f2422') },
    uAtlas: { value: atlas },
    uDeep: { value: 0 },
    uStage: { value: 0 },
  };
  const patch = (withColor: boolean) => (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${MOVE}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed.y += cellMove(); vCell = aCell; vPrint = uv; vFace = normal;`);
    if (withColor) s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COLOR}`).replace('#include <color_fragment>', PRINT);
  };
  const material = new MeshLambertMaterial({ side: DoubleSide });
  material.defines = { USE_UV: '' };
  material.onBeforeCompile = patch(true);
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  depth.defines = { USE_UV: '' };
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${MOVE}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      float up = cellMove();
      transformed.y += up;
      // Beds on their way out take their shadow with them.
      float gone = smoothstep(2.5, 7., up);
      transformed.xz = mix(transformed.xz, aCell.xy, gone);
      if (gone > .99) transformed = vec3(0., -3.2, 0.);`);
  };
  const block = new Mesh(blockGeometry(), material);
  block.customDepthMaterial = depth;
  block.castShadow = block.receiveShadow = true;
  block.frustumCulled = false;
  scene.add(block);

  const floor = new Mesh(new PlaneGeometry(60, 60), new ShadowMaterial({ opacity: 0.2, color: '#0f2422' }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -3.32;
  floor.receiveShadow = true;
  scene.add(floor);

  const sun = new DirectionalLight('#fff', 2.6);
  sun.position.set(-7, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  const sky = new HemisphereLight('#fff', '#a9c4bb', 1.7);
  scene.add(sun, sky);

  const dress = (t: ThemeName) => {
    const deep = t === 'bedrock';
    uniforms.uDeep.value = deep ? 1 : 0;
    BED_COLORS[t].forEach((c, i) => uniforms.uBeds.value[i].set(c));
    // Bedrock is lit through the crystals: more even light, softer shadows on the ground.
    sun.intensity = deep ? 2.1 : 2.6;
    sun.color.set(deep ? '#efe2ff' : '#fffdf2');
    sky.intensity = deep ? 2.6 : 1.7;
    sky.groundColor.set(deep ? '#5a3aa0' : '#a9c4bb');
    floor.material.opacity = deep ? 0.55 : 0.2;
    floor.material.color.set(deep ? '#05010c' : '#0f2422');
  };

  let depthTo = 0;
  let depthAt = 0;
  let yawTo = -0.62;
  let yaw = still ? yawTo : -1.1;
  let tilt = 0;
  let tiltTo = 0;
  let coreTo = 0;
  let coreAt = 0;
  const core = new Vector2();
  const coreGoal = new Vector2();
  let drag: { id: number; x: number; y: number; yaw: number; tilt: number } | null = null;
  let seen = false;
  let frame = 0;
  let last = 0;
  let began = 0;

  const place = () => {
    const d = depthAt;
    // Going down: the camera drops from a high three-quarter view towards the cut face.
    const el = 0.62 - Math.min(d, 3) * 0.075 + tilt;
    const dist = 27 / Math.min(1, camera.aspect * 0.92);
    const y = -1.05 - d * 0.42;
    camera.position.set(Math.sin(yaw) * Math.cos(el) * dist, y + Math.sin(el) * dist, Math.cos(yaw) * Math.cos(el) * dist);
    camera.lookAt(0, y, 0);
    uniforms.uLift.value.set(Math.min(1, Math.max(0, d)), Math.min(1, Math.max(0, d - 1)), Math.min(1, Math.max(0, d - 2)), 0);
    uniforms.uStage.value = yaw * 1.4 + tilt;
    uniforms.uCore.value.set(core.x, core.y, coreAt);
  };

  const render = () => {
    place();
    renderer.render(scene, camera);
  };

  const tick = (now: number) => {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (!began) began = now;
    const ease = (r: number) => 1 - Math.exp(-dt * r);
    uniforms.uRise.value = still ? 1 : Math.min(1, (now - began) / 1500);
    depthAt += (depthTo - depthAt) * (still ? 1 : ease(5));
    if (!drag && !still) yawTo += dt * (themeNow() === 'bedrock' ? 0.07 : 0.025) * Math.cos(now / 7000);
    yaw += (yawTo - yaw) * (still ? 1 : ease(6));
    tilt += (tiltTo - tilt) * (still ? 1 : ease(6));
    core.lerp(coreGoal, ease(9));
    coreAt += (coreTo - coreAt) * ease(coreTo ? 7 : 3.2);
    render();
    const moving = !still || Math.abs(depthTo - depthAt) > 0.002 || drag || coreAt > 0.005 || coreTo;
    if (seen && !document.hidden && moving) wake();
  };
  const wake = () => {
    if (!frame && seen && !document.hidden) frame = requestAnimationFrame(tick);
  };

  const resize = () => {
    const w = box.clientWidth;
    const h = box.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w < 700 ? 1.5 : 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    render();
  };

  const ray = new Raycaster();
  const hitAt = new Vector3();
  const aim = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    // The top of the uppermost bed still in place.
    const y = [0.75, -0.1, -1.15, -2.2][Math.min(3, Math.round(depthAt))];
    const t = (y - ray.ray.origin.y) / ray.ray.direction.y;
    if (t <= 0) return void (coreTo = 0);
    ray.ray.at(t, hitAt);
    const inside = Math.abs(hitAt.x) < 5 && Math.abs(hitAt.z) < 3.7;
    coreTo = inside ? 1 : 0;
    if (inside) {
      if (coreAt < 0.05) core.set(hitAt.x, hitAt.z);
      coreGoal.set(hitAt.x, hitAt.z);
    }
  };
  const move = (e: PointerEvent) => {
    if (drag?.id === e.pointerId) {
      yawTo = drag.yaw - (e.clientX - drag.x) * 0.008;
      if (e.pointerType === 'mouse') tiltTo = Math.max(-0.42, Math.min(0.5, drag.tilt + (e.clientY - drag.y) * 0.004));
    } else aim(e);
    wake();
  };
  const down = (e: PointerEvent) => {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: yawTo, tilt: tiltTo };
    canvas.setPointerCapture(e.pointerId);
    canvas.dataset.drag = '';
    if (e.pointerType !== 'mouse') aim(e);
    wake();
  };
  const up = (e: PointerEvent) => {
    drag = null;
    delete canvas.dataset.drag;
    if (e.pointerType !== 'mouse') coreTo = 0;
    wake();
  };
  const leave = () => {
    coreTo = 0;
    wake();
  };
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', leave);
  const io = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    wake();
  });
  io.observe(canvas);
  const ro = new ResizeObserver(resize);
  ro.observe(box);
  document.addEventListener('visibilitychange', wake);
  const onTheme = () => {
    dress(themeNow());
    render();
    wake();
  };
  document.addEventListener('themechange', onTheme);
  (canvas as Capturable).capture = (t) => {
    dress(t);
    render();
    const url = canvas.toDataURL();
    dress(themeNow());
    render();
    return url;
  };
  dress(themeNow());
  resize();

  return {
    setDepth(d) {
      depthTo = d;
      wake();
    },
    destroy() {
      cancelAnimationFrame(frame);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('themechange', onTheme);
      document.removeEventListener('visibilitychange', wake);
      renderer.dispose();
    },
  };
}
