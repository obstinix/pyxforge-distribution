// The home page's 3D: PyxForge's mark as a forged anvil, lit in a dark studio, and the work on it.
// The work is the boot-sector example's 512 bytes, one steel cell per byte (BOOT_BIN). Scrolling
// tells what PyxForge does to it, chapter by chapter ([data-stage] sections):
//   hero   a hot bar of 32 x 4 x 4 cells on the face
//   edit   the camera comes over the face
//   build  the hammer strikes three times and presses the bar flat into a 32 x 16 plate; it cools
//          and each cell shows its byte
//   boot   the cells light in the order the BIOS loads them; the signature 55 AA glows crimson
//   debug  the camera closes on offset 0; pointing at any cell names it (offset, value, source)
//   rest   the canvas steps back for the sections that are plain HTML
//   get    the anvil again, the plate finished on it
// Dragging turns the view in any direction (touch: sideways, so the page still scrolls), the
// arrow keys do the same when the view has focus, + and - zoom, 0 or the reset button go back.
// Renders only while something moves. No post-processing: MSAA, Neutral tone mapping, one
// shadowed key light and a studio environment built in code.
import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  PointsMaterial,
  AdditiveBlending,
  Quaternion,
  Raycaster,
  Scene,
  SRGBColorSpace,
  ShadowMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BOOT_BIN } from '../../lib/bootbin';
import { describeSector } from '../../lib/sector';
import listing from '../../data/boot-sector/boot.lst?raw';

export type Tier = 'full' | 'lite' | 'still';

const STAGES = ['hero', 'edit', 'build', 'boot', 'debug', 'rest', 'get'] as const;
type StageName = (typeof STAGES)[number];

// ---- camera poses, one per stage: where it looks, from which side, how far, and where on the
// screen the subject sits (a share of the width, + to the right; a share of the height, + up)
interface Pose {
  tx: number;
  ty: number;
  tz: number;
  az: number;
  el: number;
  dist: number;
  sx: number;
  sy: number;
}
const DESK: Record<StageName, Pose> = {
  hero: { tx: 0.05, ty: -1.2, tz: 0, az: -0.62, el: 0.3, dist: 17.5, sx: 0.25, sy: -0.02 },
  edit: { tx: 0.2, ty: -0.9, tz: 0, az: -0.3, el: 0.55, dist: 16, sx: 0.24, sy: 0 },
  build: { tx: 0.35, ty: -0.45, tz: 0, az: 0.42, el: 0.34, dist: 15.5, sx: 0.24, sy: 0 },
  boot: { tx: 0.17, ty: -0.2, tz: 0.05, az: 0.0, el: 1.16, dist: 11, sx: 0.25, sy: 0 },
  debug: { tx: -0.05, ty: 0, tz: 0.15, az: 0.06, el: 1.12, dist: 7.6, sx: 0.21, sy: 0 },
  rest: { tx: 0.17, ty: -0.9, tz: 0, az: 0.5, el: 0.45, dist: 15, sx: 0.25, sy: 0 },
  get: { tx: 0.05, ty: -1.1, tz: 0, az: 0.55, el: 0.34, dist: 17, sx: 0.25, sy: 0 },
};
// phones and narrow tablets: the subject in the upper part of the screen; the distance is fitted
// to the width in poseFor
const PHONE: Record<StageName, Partial<Pose>> = {
  hero: { sx: 0, sy: 0.19 },
  edit: { sx: 0, sy: 0.2 },
  build: { sx: 0, sy: 0.2 },
  boot: { sx: 0, sy: 0.22 },
  debug: { sx: 0, sy: 0.22 },
  rest: { sx: 0, sy: 0.2 },
  get: { sx: 0, sy: 0.19 },
};

const PITCH = 0.083; // one cell, one byte
const PLATE_X = 0.17; // the face's middle (the face runs from the step to the heel)
const IMPACT = new Vector3(PLATE_X, 0.34, 0);
const STRIKES = [0.3, 0.48, 0.66]; // where in the build chapter the hammer lands

const smooth = (a: number, b: number, x: number) => {
  const t = MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const damp = (cur: number, to: number, k: number, dt: number) => cur + (to - cur) * (1 - Math.exp(-k * dt));

export async function mount(host: HTMLElement, tier: Tier, model: Promise<ArrayBuffer>) {
  const still = tier === 'still';
  const lite = tier === 'lite';
  const canvas = document.createElement('canvas');
  canvas.className = 'forge-gl';
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, lite ? 1.75 : 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const camera = new PerspectiveCamera(26, 1, 0.1, 120);

  // ---- the studio: a dark room with three soft boxes, prefiltered for the metal to reflect -------
  {
    const env = new Scene();
    const room = new Mesh(new BoxGeometry(30, 16, 30), new MeshBasicMaterial({ color: new Color(0.012, 0.012, 0.014), side: BackSide }));
    room.position.y = 4;
    env.add(room);
    const box = (w: number, h: number, pos: [number, number, number], look: [number, number, number], rgb: [number, number, number]) => {
      const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(...rgb), side: BackSide }));
      m.position.set(...pos);
      m.lookAt(new Vector3(...look).multiplyScalar(2).sub(m.position));
      env.add(m);
    };
    box(18, 12, [0, 11, 1], [0, 0, 0], [3.6, 3.6, 3.7]); // overhead soft box
    box(3, 10, [-13, 4, 5], [0, 1, 0], [2.7, 2.7, 2.8]); // strip on the left
    box(3, 10, [13, 4, -3], [0, 1, 0], [1.5, 1.55, 1.65]); // cooler strip, right
    box(14, 4, [0, 3, 14], [0, 1, 0], [0.7, 0.7, 0.75]); // a faint wall behind the camera
    box(12, 1.4, [0, 1, -14], [0, 1, 0], [0.9, 0.5, 0.3]); // a low warm line behind, the forge
    const pm = new PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.035).texture;
    pm.dispose();
  }

  const key = new DirectionalLight(0xfff6ec, 4.2);
  key.position.set(-4.5, 10, 6.5);
  key.castShadow = true;
  key.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -5.5, right: 5.5, top: 5.5, bottom: -5.5, near: 1, far: 30 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  scene.add(key);
  // a cool rim from behind, so the silhouette separates from the dark ground
  const rim = new DirectionalLight(0xe4eaf2, 1.5);
  rim.position.set(7, 5, -8);
  scene.add(rim);

  const FLOOR = -2.8;
  const ground = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: 0.5 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = FLOOR;
  ground.receiveShadow = true;
  scene.add(ground);
  // a soft pool of occlusion right under the anvil, where no shadow map reaches
  {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(0,0,0,0.75)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.3)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const ao = new Mesh(new PlaneGeometry(6.6, 3.4), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }));
    ao.rotation.x = -Math.PI / 2;
    ao.position.set(0.1, FLOOR + 0.002, 0);
    scene.add(ao);
  }

  // ---- forged steel: a little scale and roughness that varies across the surface ------------------
  const forged = (m: MeshStandardMaterial, scale: number, amount: number) => {
    m.onBeforeCompile = (sh: WebGLProgramParametersWithUniforms) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position;');
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vObjPos;
          float hash3(vec3 p){ p = fract(p*0.3183099 + .1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
          float vnoise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
            return mix(mix(mix(hash3(i+vec3(0,0,0)),hash3(i+vec3(1,0,0)),f.x), mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
                       mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x), mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y), f.z); }`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          float n1 = vnoise(vObjPos * ${scale.toFixed(2)});
          float n2 = vnoise(vObjPos * ${(scale * 4.3).toFixed(2)});
          float scaleN = n1 * 0.65 + n2 * 0.35;
          roughnessFactor = clamp(roughnessFactor + (scaleN - 0.5) * ${amount.toFixed(2)}, 0.08, 1.0);
          diffuseColor.rgb *= 0.92 + 0.12 * scaleN;`,
        );
    };
    return m;
  };
  const M = {
    body: forged(new MeshPhysicalMaterial({ color: 0x80858b, metalness: 0.55, roughness: 0.48, clearcoat: 0.15, clearcoatRoughness: 0.5 }), 7.5, 0.16),
    face: forged(new MeshPhysicalMaterial({ color: 0xc4c8cd, metalness: 1, roughness: 0.36 }), 3.5, 0.05),
    head: forged(new MeshPhysicalMaterial({ color: 0x8d9298, metalness: 0.85, roughness: 0.36 }), 9, 0.12),
    wood: new MeshStandardMaterial({ color: 0x5a3d26, metalness: 0, roughness: 0.62 }),
  };

  // ---- the model ------------------------------------------------------------------------------------
  const gltf = await new GLTFLoader().parseAsync(await model, '');
  const anvil = gltf.scene.getObjectByName('Anvil') as Mesh | undefined;
  const handle = gltf.scene.getObjectByName('Handle') as Mesh | undefined;
  const head = gltf.scene.getObjectByName('Head') as Mesh | undefined;
  if (!anvil || !handle || !head) throw new Error('forge.glb: missing objects');
  const skin = (o: Object3D, pick: (name: string) => Material) =>
    o.traverse((c) => {
      const m = c as Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const next = mats.map((x) => pick(x.name));
      m.material = next.length === 1 ? next[0] : next;
    });
  skin(anvil, (n) => (n === 'face' ? M.face : M.body));
  skin(handle, () => M.wood);
  skin(head, () => M.head);
  anvil.position.set(0, 0, 0);
  scene.add(anvil);
  // The hammer: the handle's end is its origin, the head along +x at y = 2. A pivot at the grip.
  const hammer = new Group();
  handle.position.set(0, 0, 0);
  handle.rotation.set(0, 0, 0);
  hammer.add(handle);
  scene.add(hammer);
  // A pose from the handle's direction (local +y) and where the striking face points (local +x).
  const basis = (handle: Vector3, face: Vector3) => {
    const u = handle.clone().normalize();
    const x = face.clone().addScaledVector(u, -face.dot(u)).normalize();
    const z = new Vector3().crossVectors(x, u);
    return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, u, z));
  };
  // at rest: lying on the floor behind the anvil, on its side
  const rest = { pos: new Vector3(-0.6, FLOOR + 0.11, -1.75), quat: basis(new Vector3(1, 0, 0.3), new Vector3(0, 0, 1)) };
  // in hand: the grip above the heel, the head's centre over the work so its face lands on it
  const grip = new Vector3(2.2, 0.66, 0.62);
  const headC = new Vector3(PLATE_X, 0.34 + 0.49, 0);
  const reach = grip.distanceTo(headC);
  const strikeQ = basis(headC.clone().sub(grip), new Vector3(0, -1, 0));
  const swingAxis = new Vector3(0, 0, 1).applyQuaternion(strikeQ);

  // ---- the work: 512 cells ---------------------------------------------------------------------------
  const info = describeSector(listing);
  const cellGeo = new RoundedBoxGeometry(PITCH * 0.9, PITCH * 0.9, PITCH * 0.9, lite ? 1 : 2, PITCH * 0.14);
  cellGeo.setAttribute('aUv', (cellGeo.getAttribute('uv') as Float32BufferAttribute).clone());
  const glow = new InstancedBufferAttribute(new Float32Array(512 * 3), 3).setUsage(DynamicDrawUsage);
  const byteAttr = new InstancedBufferAttribute(Float32Array.from(BOOT_BIN), 1);
  cellGeo.setAttribute('aGlow', glow);
  cellGeo.setAttribute('aByte', byteAttr);
  const atlas = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const g = c.getContext('2d')!;
    g.fillStyle = '#000';
    g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = '#fff';
    g.font = '600 30px "JetBrains Mono", ui-monospace, monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let v = 0; v < 256; v++) g.fillText(v.toString(16).toUpperCase().padStart(2, '0'), (v % 16) * 64 + 32, Math.floor(v / 16) * 64 + 34);
    const t = new CanvasTexture(c);
    t.anisotropy = 8;
    return t;
  })();
  const uLabels = { value: 0 };
  const cellMat = new MeshStandardMaterial({ color: 0xffffff, metalness: 0.5, roughness: 0.42 });
  cellMat.onBeforeCompile = (sh) => {
    sh.uniforms.uAtlas = { value: atlas };
    sh.uniforms.uLabels = uLabels;
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aGlow; attribute float aByte; attribute vec2 aUv;
        varying vec3 vGlow; varying float vByte; varying vec2 vCellUv; varying float vTop;`,
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow; vByte = aByte; vCellUv = aUv; vTop = step(0.9, normal.y);');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uAtlas; uniform float uLabels;
        varying vec3 vGlow; varying float vByte; varying vec2 vCellUv; varying float vTop;`,
      )
      .replace(
        'vec3 totalEmissiveRadiance = emissive;',
        `vec2 cellA = vec2(mod(vByte, 16.0), floor(vByte / 16.0));
        vec2 guv = vec2((cellA.x + vCellUv.x) / 16.0, 1.0 - (cellA.y + 1.0 - vCellUv.y) / 16.0);
        float glyph = texture2D(uAtlas, guv).r * vTop * uLabels;
        vec3 totalEmissiveRadiance = emissive + vGlow * mix(0.5 + 0.6 * vTop, 0.14 + 2.6 * glyph, uLabels);`,
      )
      .replace('#include <color_fragment>', '#include <color_fragment>\n        diffuseColor.rgb *= 1.0 - 0.8 * glyph;');
  };
  const cells = new InstancedMesh(cellGeo, cellMat, 512);
  cells.castShadow = true;
  cells.receiveShadow = true;
  cells.instanceMatrix.setUsage(DynamicDrawUsage);
  const kind = Array.from(BOOT_BIN, (_, i) => (i >= 510 ? 2 : i < 0x4b ? 1 : 0)); // 0 pad, 1 code, 2 signature
  {
    const c = new Color();
    for (let i = 0; i < 512; i++) {
      c.set(kind[i] === 1 ? 0x9da2a8 : kind[i] === 2 ? 0x9a9092 : 0x868b91);
      cells.setColorAt(i, c);
    }
  }
  scene.add(cells);
  // where each cell sits as a bar (32 x 4 x 4) and as a plate (32 x 16)
  const barPos = new Float32Array(512 * 3);
  const platePos = new Float32Array(512 * 3);
  for (let i = 0; i < 512; i++) {
    const c = i & 31;
    const r = i >> 5;
    const x = PLATE_X + (c - 15.5) * PITCH;
    barPos.set([x, PITCH * (0.5 + (r >> 2)), (1.5 - (r & 3)) * PITCH], i * 3);
    // row 0, where the code is, along the front edge
    platePos.set([x, PITCH * 0.5, (7.5 - r) * PITCH], i * 3);
  }

  // sparks at each strike: short amber streaks, a few dozen, gone in under a second
  const SPARKS = lite ? 60 : 110;
  const sparkGeo = new BufferGeometry();
  const sparkPos = new Float32Array(SPARKS * 3);
  const sparkVel = new Float32Array(SPARKS * 3);
  sparkGeo.setAttribute('position', new Float32BufferAttribute(sparkPos, 3).setUsage(DynamicDrawUsage));
  const sparkMat = new PointsMaterial({ color: new Color(3.2, 1.5, 0.45), size: 0.045, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false });
  const sparks = new Points(sparkGeo, sparkMat);
  sparks.frustumCulled = false;
  scene.add(sparks);
  let sparkT = -1;
  const burst = () => {
    if (still) return;
    for (let i = 0; i < SPARKS; i++) {
      sparkPos.set([IMPACT.x + (Math.random() - 0.5) * 0.3, 0.32, (Math.random() - 0.5) * 0.3], i * 3);
      const a = Math.random() * Math.PI * 2;
      const up = 0.6 + Math.random() * 1.8;
      const out = 1.2 + Math.random() * 2.6;
      sparkVel.set([Math.cos(a) * out, up, Math.sin(a) * out], i * 3);
    }
    sparkT = 0;
    need();
  };

  // ---- the page: stages, scroll, size ---------------------------------------------------------------
  const sections = STAGES.map((n) => document.querySelector<HTMLElement>(`[data-stage="${n}"]`));
  let W = 1;
  let H = 1;
  let phone = false;
  const size = () => {
    W = host.clientWidth || innerWidth;
    H = host.clientHeight || innerHeight;
    phone = W < 1000;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    need();
  };
  // s: the stage index plus how far through that stage the middle of the screen is
  const readS = () => {
    const mid = innerHeight * 0.5;
    let best = 0;
    for (let i = 0; i < sections.length; i++) {
      const el = sections[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.top <= mid) best = i + MathUtils.clamp((mid - r.top) / Math.max(1, r.height), 0, 1);
    }
    return best;
  };
  let sTarget = readS();
  let s = sTarget;
  let lastScroll = 0;
  const footer = document.querySelector<HTMLElement>('.site-footer');
  addEventListener(
    'scroll',
    () => {
      sTarget = readS();
      lastScroll = performance.now();
      if (hot >= 0 || picked >= 0) {
        hot = picked = -1;
        tipFor(-1);
      }
      need();
    },
    { passive: true },
  );
  new ResizeObserver(size).observe(host);

  // ---- the visitor's own view: drag, keys, pinch, zoom -----------------------------------------------
  const user = { az: 0, el: 0, zoom: 1, vaz: 0, vel: 0 };
  let dragging = false;
  let moved = 0;
  let lastMove = 0;
  const pointers = new Map<number, { x: number; y: number }>();
  let pinch0 = 0;
  let zoom0 = 1;
  const clampUser = (base: Pose) => {
    user.el = MathUtils.clamp(user.el, -0.32 - base.el, 1.48 - base.el);
    user.zoom = MathUtils.clamp(user.zoom, 0.55, 1.7);
  };
  canvas.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
      zoom0 = user.zoom;
    }
    dragging = true;
    moved = 0;
    user.vaz = user.vel = 0;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* the pointer already went away */
    }
    document.documentElement.classList.add('forge-dragging');
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) {
      hover(e);
      return;
    }
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch0 > 0) user.zoom = zoom0 * (pinch0 / d);
    } else {
      moved += Math.abs(dx) + Math.abs(dy);
      lastMove = performance.now();
      user.vaz = -dx * 0.0062;
      user.vel = e.pointerType === 'touch' ? 0 : dy * 0.0048;
      user.az += user.vaz;
      user.el += user.vel;
    }
    need();
  });
  const up = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      dragging = false;
      document.documentElement.classList.remove('forge-dragging');
      // no fling when the finger stopped before it lifted, or when motion is reduced
      if (still || performance.now() - lastMove > 90) user.vaz = user.vel = 0;
      if (moved < 4 && e.type === 'pointerup') hover(e, true);
    }
    need();
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => tipFor(-1));
  // trackpad pinches arrive as ctrl + wheel; a plain wheel always scrolls the page
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      user.zoom *= Math.exp(e.deltaY * 0.01);
      need();
    },
    { passive: false },
  );
  const view = host.querySelector<HTMLElement>('[data-forge-view]');
  view?.addEventListener('keydown', (e) => {
    const k = e.key;
    const step = e.shiftKey ? 0.35 : 0.12;
    if (k === 'ArrowLeft') user.az += step;
    else if (k === 'ArrowRight') user.az -= step;
    else if (k === 'ArrowUp') user.el += step;
    else if (k === 'ArrowDown') user.el -= step;
    else if (k === '+' || k === '=') user.zoom /= 1.12;
    else if (k === '-' || k === '_') user.zoom *= 1.12;
    else if (k === '0' || k === 'Home') resetView();
    else return;
    e.preventDefault();
    need();
  });
  const resetView = () => {
    user.vaz = user.vel = 0;
    resetting = true;
    need();
  };
  let resetting = false;
  document.querySelectorAll<HTMLButtonElement>('[data-forge-reset]').forEach((b) => b.addEventListener('click', resetView));

  // ---- pointing at a cell names it ----------------------------------------------------------------
  const tip = document.querySelector<HTMLElement>('[data-cell-tip]');
  const ray = new Raycaster();
  const ndc = new Vector2();
  let hot = -1;
  let picked = -1;
  const hex = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
  const tipFor = (i: number, x = 0, y = 0) => {
    if (!tip) return;
    if (i < 0) {
      tip.hidden = true;
      return;
    }
    const b = info[i];
    tip.querySelector('[data-tip-addr]')!.textContent = `0x${hex(0x7c00 + i, 4)}`;
    tip.querySelector('[data-tip-off]')!.textContent = `offset ${i}`;
    tip.querySelector('[data-tip-val]')!.textContent = hex(b.value);
    tip.querySelector('[data-tip-what]')!.textContent = b.what;
    tip.querySelector('[data-tip-line]')!.textContent = b.line ? `boot.asm, line ${b.line}` : '';
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    tip.style.left = `${Math.min(innerWidth - r.width - 12, x + 16)}px`;
    tip.style.top = `${Math.max(12, Math.min(innerHeight - r.height - 12, y - r.height - 14))}px`;
  };
  const pickable = () => uLabels.value > 0.6 && s > 2.75 && s < 5;
  const hover = (e: PointerEvent, click = false) => {
    if (!pickable()) {
      if (hot !== -1) {
        hot = -1;
        tipFor(-1);
        need();
      }
      canvas.style.cursor = '';
      return;
    }
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(cells, false)[0];
    const id = hit?.instanceId ?? -1;
    if (click) picked = id === picked ? -1 : id;
    if (id !== hot) {
      hot = id;
      need();
    }
    canvas.style.cursor = id >= 0 ? 'pointer' : '';
    tipFor(id >= 0 ? id : picked, e.clientX, e.clientY);
  };

  // ---- state from the scroll position -----------------------------------------------------------------
  // flat: 0 bar .. 1 plate, in three presses; heat: 1 glowing .. 0 cold; lit: how many cells booted
  const workAt = (x: number) => {
    const build = MathUtils.clamp(x - 2, 0, 1);
    let flat = 0;
    for (const t of STRIKES) flat += smooth(t, t + 0.05, build) / STRIKES.length;
    if (x >= 3) flat = 1;
    const heat = x < 2 ? 1 : x < 3 ? 1 - smooth(STRIKES[2] + 0.04, 0.95, build) : 0;
    const boot = MathUtils.clamp(x - 3, 0, 1);
    const lit = x >= 4 ? 1 : smooth(0.12, 0.8, boot);
    return { flat, heat, lit, build };
  };
  // the hammer's angle above the work in the build chapter (0 on the work) and how far it is in hand
  const hammerAt = (build: number) => {
    const inHand = smooth(0.05, 0.2, build) * (1 - smooth(0.78, 0.92, build));
    let lift = 1;
    for (const t of STRIKES) lift = Math.min(lift, smooth(0, 0.09, Math.abs(build - t)));
    return { inHand, angle: 0.78 * lift };
  };

  // ---- one frame --------------------------------------------------------------------------------------
  const tmpM = new Matrix4();
  const tmpQ = new Quaternion();
  const tmpV = new Vector3();
  const one = new Vector3(1, 1, 1);
  const glowC = new Color();
  const cur: Pose = { ...DESK.hero };
  let first = true;
  let raf = 0;
  let last = performance.now();
  let lastStrike = -1;
  const poseFor = (x: number): Pose => {
    const i = Math.min(STAGES.length - 1, Math.floor(x));
    const j = Math.min(STAGES.length - 1, i + 1);
    const f = smooth(0.45, 1, x - i);
    const a = { ...DESK[STAGES[i]], ...(phone ? PHONE[STAGES[i]] : {}) };
    const b = { ...DESK[STAGES[j]], ...(phone ? PHONE[STAGES[j]] : {}) };
    const out = {} as Pose;
    for (const k of Object.keys(a) as (keyof Pose)[]) out[k] = a[k] + (b[k] - a[k]) * f;
    // On a desktop the subject has about half of a 16:10 screen; on a phone it has the whole
    // width, so the camera stands back as far as the narrower frame needs.
    if (phone) out.dist *= Math.max(1, 0.82 / camera.aspect);
    // a desktop window narrower than 16:10 gives the subject less width: stand back to match
    else out.dist *= Math.max(1, 1.6 / camera.aspect);
    return out;
  };

  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    let busy = false;

    s = still ? sTarget : damp(s, sTarget, 7, dt);
    if (Math.abs(s - sTarget) > 0.0005) busy = true;
    // reduced motion: no travel between chapters; each shows its own camera and its final state
    const sPose = still ? Math.floor(s) : s;
    const sWork = still ? Math.min(STAGES.length - 1, Math.floor(s) + 0.999) : s;
    const target = poseFor(sPose);

    // the visitor's offsets: inertia after a drag, eased home when reset or when the page moves on
    if (!dragging) {
      // the glide is per 60 Hz frame, scaled by the real frame time so 120 Hz screens match
      user.az += user.vaz * dt * 60;
      user.el += user.vel * dt * 60;
      user.vaz *= Math.exp(-dt * 6);
      user.vel *= Math.exp(-dt * 6);
      if (Math.abs(user.vaz) + Math.abs(user.vel) > 1e-4) busy = true;
      const scrolling = now - lastScroll < 400;
      if (resetting || scrolling) {
        const k = resetting ? 5 : 1.6;
        user.az = damp(user.az, 0, k, dt);
        user.el = damp(user.el, 0, k, dt);
        user.zoom = damp(user.zoom, 1, k, dt);
        if (Math.abs(user.az) + Math.abs(user.el) + Math.abs(user.zoom - 1) < 1e-3) resetting = false;
        else busy = true;
      }
    }
    clampUser(target);
    for (const k of Object.keys(cur) as (keyof Pose)[]) {
      const goal = target[k] * (k === 'dist' ? user.zoom : 1) + (k === 'az' ? user.az : k === 'el' ? user.el : 0);
      cur[k] = first || still ? goal : damp(cur[k], goal, dragging ? 14 : 6, dt);
      if (Math.abs(cur[k] - goal) > 1e-4) busy = true;
    }
    first = false;

    camera.position.set(
      cur.tx + cur.dist * Math.cos(cur.el) * Math.sin(cur.az),
      cur.ty + cur.dist * Math.sin(cur.el),
      cur.tz + cur.dist * Math.cos(cur.el) * Math.cos(cur.az),
    );
    camera.lookAt(cur.tx, cur.ty, cur.tz);
    // once the footer scrolls into view, lift the anvil into the part of the window still free
    const footTop = footer ? footer.getBoundingClientRect().top : H;
    const lift = MathUtils.clamp(H - footTop, 0, H * 0.6) / 2;
    camera.setViewOffset(W, H, -cur.sx * W, cur.sy * H + lift, W, H);
    camera.updateProjectionMatrix();

    // the work
    const w = workAt(sWork);
    uLabels.value = smooth(0.15, 0.6, 1 - w.heat) * w.flat;
    const sweep = w.lit * 540;
    for (let i = 0; i < 512; i++) {
      const sq = Math.min(1, Math.max(0, (i % 32) / 31 + 0.15 * Math.sin(i * 12.9898)) * 0.55 + 0.45 * Math.min(1, Math.abs((i >> 5) - 7.5) / 7.5));
      // heat: hotter in the middle of the bar
      const h = w.heat * (1 - 0.45 * sq);
      let gr = 0;
      let gg = 0;
      let gb = 0;
      if (h > 0.001) {
        glowC.setRGB(1.5 * h + 1.3 * h * h, 0.1 * h + 0.95 * h * h * h, 0.02 * h + 0.16 * h * h * h * h);
        gr = glowC.r;
        gg = glowC.g;
        gb = glowC.b;
      }
      // booted: lit in load order, each cell fading in over a short sweep
      const on = MathUtils.clamp((sweep - i) / 28, 0, 1);
      if (on > 0 && w.heat < 0.05) {
        if (kind[i] === 2) {
          gr += 2.2 * on;
          gg += 0.18 * on;
          gb += 0.22 * on;
        } else {
          const k = kind[i] === 1 ? 1 : 0.07;
          gr += 1.1 * k * on;
          gg += 0.62 * k * on;
          gb += 0.2 * k * on;
        }
      }
      if (i === hot || i === picked) {
        gr += 0.25;
        gg += 0.25;
        gb += 0.27;
      }
      glow.setXYZ(i, gr, gg, gb);

      const f = w.flat;
      const bx = barPos[i * 3];
      tmpV.set(
        bx,
        barPos[i * 3 + 1] + (platePos[i * 3 + 1] - barPos[i * 3 + 1]) * f,
        barPos[i * 3 + 2] + (platePos[i * 3 + 2] - barPos[i * 3 + 2]) * f,
      );
      // the hovered cell, and offset 0 in the debug chapter (the instruction pointer), stand up
      const lift = (i === hot || i === picked ? 0.035 : 0) + (i === 0 ? 0.04 * smooth(3.7, 4.1, s) * (s < 5 ? 1 : 0) : 0);
      tmpV.y += lift;
      tmpM.compose(tmpV, tmpQ.identity(), one);
      cells.setMatrixAt(i, tmpM);
    }
    glow.needsUpdate = true;
    cells.instanceMatrix.needsUpdate = true;
    if (s > 3 && s < 4.2 && w.lit < 1) busy = true;

    // the hammer: picked up off the floor, swung about the grip, put back
    {
      const hm = hammerAt(w.build);
      const q = tmpQ.setFromAxisAngle(swingAxis, hm.angle).multiply(strikeQ);
      hammer.position.copy(rest.pos).lerp(grip, hm.inHand);
      hammer.quaternion.copy(rest.quat).slerp(q, hm.inHand);
      hammer.scale.setScalar(1 + (reach / 2.0 - 1) * hm.inHand);
    }
    const strikeNow = STRIKES.findIndex((t) => Math.abs(w.build - t) < 0.012);
    if (strikeNow >= 0 && strikeNow !== lastStrike && sTarget > s - 0.01) burst();
    lastStrike = strikeNow >= 0 ? strikeNow : Math.abs(w.build - STRIKES[Math.max(0, lastStrike)]) > 0.05 ? -1 : lastStrike;

    // sparks
    if (sparkT >= 0) {
      sparkT += dt;
      const life = 0.8;
      for (let i = 0; i < SPARKS; i++) {
        sparkVel[i * 3 + 1] -= 9.8 * dt;
        for (let k = 0; k < 3; k++) sparkPos[i * 3 + k] += sparkVel[i * 3 + k] * dt;
      }
      sparkGeo.attributes.position.needsUpdate = true;
      sparkMat.opacity = Math.max(0, 1 - sparkT / life);
      if (sparkT > life) {
        sparkT = -1;
        sparkMat.opacity = 0;
      } else busy = true;
    }

    // the canvas steps back between the chapters and the call to action
    const away = s > 4.75 && s < 5.75;
    host.classList.toggle('away', away);
    if (!away || first) renderer.render(scene, camera);
    host.classList.add('ready');
    if (busy || dragging) need();
  };
  function need() {
    if (!raf) raf = requestAnimationFrame(frame);
  }
  size();
  need();
  if (import.meta.env.DEV) Object.assign(window, { __forge: { hammer, camera, cells, get s() { return s; }, workAt, hammerAt } });
  return { need };
}
