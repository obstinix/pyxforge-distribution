// The bench: the home page's one 3D scene, fixed behind the story. PyxForge's anvil (modelled in
// Blender from the mark, scripts/blender/workbench.py), the example's 512 bytes as 64 blocks, the
// hammer, a floppy disk, the mark's crimson piece and amber spark, and the program's 51 Go packages.
// The page's IDE panels are lifted into the same space (CSS3D) on devices that can run it.
//
// Scroll is the only clock for the story: each chapter of the page has a camera station that holds
// through most of the chapter and blends to the next near its end. The visitor can take the camera
// at any time (drag, pinch, Ctrl+wheel, the HUD, or the arrow keys on the HUD's view button); it
// eases back to the story once they scroll on.
//
// Everything that looks touchable is: hover names a byte block, a package, the anvil, the hammer, the
// piece or the disk; clicking strikes the anvil, pins a block (in debug it sets a breakpoint there),
// reboots the machine from the disk, or opens a package's part of the program.
import {
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  DynamicDrawUsage,
  EdgesGeometry,
  Fog,
  GridHelper,
  Group,
  HemisphereLight,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  Euler,
  Quaternion,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Raycaster,
  RingGeometry,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  DoubleSide,
  ShadowMaterial,
  PCFSoftShadowMap,
  Box3,
  PMREMGenerator,
  PointLight,
  CanvasTexture,
  PlaneGeometry,
  type Material,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';
import { BLOCK_LIST, hex } from '../../lib/bootbin';

export type Tier = 'full' | 'lite' | 'still';

type V3 = [number, number, number];
interface Station {
  at: V3; // what the shot is of
  az: number; // camera turn about y, from +z
  el: number; // camera elevation
  d: number; // distance
}
interface Pkg {
  n: string;
  f: number;
  g: string;
  t: string;
  net: boolean;
}

// Camera stations, one per chapter (data-ch on the page's sections). The bench's world: the anvil's
// face is y = 0, centred on the origin, horn to -x, feet on the floor at y = -2.2.
const STATIONS: Record<string, Station> = {
  forge: { at: [-0.3, -0.95, 0], az: 0.62, el: 0.22, d: 14.2 },
  edit: { at: [-3.2, 1.2, -1.0], az: 0.55, el: 0.16, d: 10.2 },
  build: { at: [0.9, 0.45, 0.5], az: -0.34, el: 0.42, d: 10.6 },
  boot: { at: [3.6, 1.25, -1.4], az: -0.62, el: 0.2, d: 7.8 },
  debug: { at: [0.7, 1.45, -2.5], az: 0.08, el: 0.3, d: 8.4 },
  go: { at: [-1.25, -0.6, 0], az: 0.35, el: 0.46, d: 19.5 },
  cli: { at: [-0.6, 0.4, 0], az: -0.7, el: 0.3, d: 14 },
  limits: { at: [-0.3, -1.2, 0], az: 0.9, el: 0.24, d: 21 },
  get: { at: [-0.6, 0, 0], az: 0.0, el: 1.05, d: 15.5 },
};
const camOf = (s: Station): V3 => [s.at[0] + s.d * Math.cos(s.el) * Math.sin(s.az), s.at[1] + s.d * Math.sin(s.el), s.at[2] + s.d * Math.cos(s.el) * Math.cos(s.az)];
// Where each lifted panel sits, in its chapter's shot: offsets in screen pixels from the shot's
// subject (x right, y down), dz toward the camera in world units, a turn about y added to the
// camera's own, and its CSS width. Panels are scaled to show at about 95% of their CSS size when
// their chapter holds, so their text stays crisp and readable at any viewport.
// In the forge's opening shot the four bench panels wait in a half-ring around the anvil, small and
// recessed (offsets in the forge camera's screen pixels, and a scale); each flies to its own place as
// its chapter arrives.
const RING: Record<string, { x: number; y: number; dz: number; k: number }> = {};
const PLACES: Record<string, { ch: string; x: number; y: number; dz: number; ry?: number; w: number }> = {
  // the Explorer docked to the editor's left, as in the app
  files: { ch: 'edit', x: -268, y: -64, dz: 0, w: 236 },
  editor: { ch: 'edit', x: 118, y: -10, dz: 0, w: 486 },
  build: { ch: 'build', x: 50, y: -150, dz: 0.8, w: 540 },
  machine: { ch: 'boot', x: -40, y: -20, dz: 0.4, w: 600 },
  debugger: { ch: 'debug', x: 10, y: -10, dz: 0.4, w: 620 },
};

const css = (name: string, fb: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fb;
const rand = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const smooth = (t: number) => t * t * (3 - 2 * t);

export function mount(stage: HTMLElement, tier: Tier, model: Promise<ArrayBuffer>) {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: tier === 'full', alpha: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  let dpr = Math.min(devicePixelRatio, tier === 'full' ? 2 : 1.5);
  renderer.setPixelRatio(dpr);
  // Real shadows from the key light on wide screens; phones keep the soft contact shadow only.
  renderer.shadowMap.enabled = tier === 'full';
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.domElement.className = 'bench-gl';
  stage.prepend(renderer.domElement);

  const C = {
    chalk: new Color(css('--chalk', '#f0ebe1')),
    crimson: new Color(css('--crimson', '#e2333f')),
    amber: new Color(css('--amber', '#e8a343')),
    ink: new Color(css('--ink-2', '#0d0c0b')),
    steel: new Color('#d8d2c7'),
    pad: new Color('#4a4239'),
    hot: new Color('#ff7a3d'),
    sage: new Color(css('--sage', '#9fb08c')),
  };

  const scene = new Scene();
  scene.fog = new Fog(C.ink, 12, 30);
  // A soft studio room for the steel to reflect: without one, metal reads as flat brown plastic.
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();
  const camera = new PerspectiveCamera(30, 1, 0.1, 120);
  let frameShift = 0; // share of the view the subject sits right of centre
  let distK = 1; // narrow screens stand further back, so the whole bench fits between the lines
  // The opening shot frames the anvil into the page's stage box (between the headline and the
  // foot): a vertical view offset puts it at the box's middle, and the distance fits it to the box.
  const stageBox = document.querySelector<HTMLElement>('[data-anvil-stage]');
  let stageOffset = 0;
  let anvilCentreY = -0.95;
  let viewOffsetNow = 0;

  // ---- light and floor -----------------------------------------------------------------------
  scene.add(new HemisphereLight(new Color('#f6ecdf'), new Color('#1a1512'), 0.45));
  scene.add(new AmbientLight(0xffffff, 0.12));
  const key = new DirectionalLight(new Color('#ffeedd'), 2.9);
  key.position.set(-4, 8, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -6;
  key.shadow.camera.right = key.shadow.camera.top = 6;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 30;
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new DirectionalLight(new Color('#b4c8d6'), 1.6);
  rim.position.set(6, 3.5, -7);
  scene.add(rim);
  // the hot ingot lights the anvil's face around it
  const glow = new PointLight(new Color('#ff3b2f'), 0, 5, 1.6);
  glow.position.set(0.25, 0.7, 0);
  scene.add(glow);
  const FLOOR = -2.2; // the anvil's feet stand here
  // The drafting grid, laid as the floor: minor lines every quarter unit, majors every unit.
  const minor = new GridHelper(60, 240, C.chalk, C.chalk);
  (minor.material as LineBasicMaterial).transparent = true;
  (minor.material as LineBasicMaterial).opacity = 0.018;
  minor.position.y = FLOOR;
  const major = new GridHelper(60, 60, C.chalk, C.chalk);
  (major.material as LineBasicMaterial).transparent = true;
  (major.material as LineBasicMaterial).opacity = 0.05;
  major.position.y = FLOOR + 0.001;
  scene.add(minor, major);

  const world = new Group();
  scene.add(world);
  // a soft contact shadow under the anvil, so it stands on the floor instead of floating over it
  const shadowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(0,0,0,0.85)');
    r.addColorStop(0.55, 'rgba(0,0,0,0.4)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    return new CanvasTexture(c);
  })();
  const contact = new Mesh(new PlaneGeometry(7.2, 4.2), new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2;
  contact.userData.keep = true; // a shadow has no wireframe in the other dimension
  // the floor that receives the key light's shadow: invisible itself, only the shadow shows
  const shadowFloor = new Mesh(new PlaneGeometry(12, 9), new ShadowMaterial({ opacity: 0.42 }));
  shadowFloor.rotation.x = -Math.PI / 2;
  shadowFloor.position.y = FLOOR + 0.002;
  shadowFloor.receiveShadow = true;
  shadowFloor.userData.keep = true;
  scene.add(shadowFloor);
  contact.visible = true;
  contact.position.set(-0.4, FLOOR + 0.004, 0);
  scene.add(contact);

  // ---- anvil, hammer, floppy (Blender) ------------------------------------------------------
  const steel = new MeshStandardMaterial({ color: new Color('#4a4743'), metalness: 0.72, roughness: 0.46, flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const face = new MeshStandardMaterial({ color: new Color('#b3aea6'), metalness: 0.9, roughness: 0.22, flatShading: true });
  const wood = new MeshStandardMaterial({ color: new Color('#5a3a24'), roughness: 0.8, flatShading: true });
  const diskMat = new MeshStandardMaterial({ color: new Color('#26221e'), roughness: 0.6, flatShading: true });
  const shutterMat = new MeshStandardMaterial({ color: new Color('#b9b5ad'), metalness: 0.85, roughness: 0.3, flatShading: true });
  const labelMat = new MeshStandardMaterial({ color: C.crimson, roughness: 0.7, flatShading: true });
  const edgeMat = new LineBasicMaterial({ color: C.chalk, transparent: true, opacity: 0.22 });
  const anvil = new Group();
  const hammerPivot = new Group();
  const hammer = new Group();
  const floppy = new Group();
  world.add(anvil, hammerPivot, floppy);
  hammerPivot.add(hammer);
  hammerPivot.position.set(2.05, 0.12, 0.05);
  const HAMMER_REST = 1.22; // lying across the anvil's face, as a smith leaves it
  const HAMMER_UP = -0.5;
  const HAMMER_HIT = Math.PI / 2 - 0.04;
  hammerPivot.rotation.z = HAMMER_REST;
  const pickables: Object3D[] = [];
  const named = new Map<Object3D, string>();
  const matFor = (name: string): Material => ({ steel, face, handle: wood, disk: diskMat, shutter: shutterMat, label: labelMat } as Record<string, Material>)[name] ?? steel;
  // The model's bytes were requested alongside this chunk (index.ts), so they arrive in parallel.
  const onModel = (g: { scene: Object3D }) => {
      g.scene.traverse((o) => {
        const m = o as Mesh;
        if (!m.isMesh) return;
        m.castShadow = true;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        m.material = mats.length > 1 ? mats.map((x) => matFor(x.name)) : matFor(mats[0].name);
      });
      const take = (name: string) => g.scene.getObjectByName(name);
      const a = take('Anvil');
      if (a) {
        anvil.add(a);
        a.traverse((o) => {
          const m = o as Mesh;
          if (m.isMesh) m.add(new LineSegments(new EdgesGeometry(m.geometry, 28), edgeMat));
        });
        pickables.push(a);
        named.set(a, 'anvil');
        // Stand the floor (and the contact shadow) at the anvil's real feet, so no part of it sinks
        // below the drafting grid.
        anvil.updateMatrixWorld(true);
        const feet = new Box3().setFromObject(anvil).min.y;
        minor.position.y = feet - 0.002;
        major.position.y = feet - 0.001;
        contact.position.y = feet;
        shadowFloor.position.y = feet + 0.001;
        anvilCentreY = (feet + new Box3().setFromObject(anvil).max.y) / 2;
      }
      const h = take('Hammer');
      if (h) {
        hammer.add(h);
        h.scale.setScalar(0.85);
        pickables.push(h);
        named.set(h, 'hammer');
      }
      const f = take('Floppy');
      if (f) {
        floppy.add(f);
        pickables.push(f);
        named.set(f, 'floppy');
      }
      // a visitor already inside the machine sees the model arrive as phosphor too
      if (document.documentElement.dataset.dim === 'phosphor') setDimension('phosphor');
      ready = true;
  };
  const noModel = () => {
    ready = true; // the bytes and panels still work without the models
  };
  model.then((buf) => new GLTFLoader().parse(buf, '/models/', onModel, noModel), noModel);
  let ready = false;
  floppy.visible = false;

  // The mark's crimson piece and amber spark, over the anvil.
  const piece = new Mesh(new OctahedronGeometry(0.34, 0), new MeshStandardMaterial({ color: C.crimson, roughness: 0.45, metalness: 0.1, flatShading: true }));
  piece.add(new LineSegments(new EdgesGeometry(piece.geometry), new LineBasicMaterial({ color: C.chalk, transparent: true, opacity: 0.35 })));
  const spark = new Mesh(new OctahedronGeometry(0.11, 0), new MeshBasicMaterial({ color: C.amber }));
  // Kept for the phosphor dimension's material swap only: the opening's hot piece is the ingot.
  piece.visible = spark.visible = false;

  // ---- the 512 bytes ---------------------------------------------------------------------------
  const N = BLOCK_LIST.length;
  const cell = 0.17;
  const heights = BLOCK_LIST.map((b) => (b.kind === 'sig' ? 0.16 : b.kind === 'pad' ? 0.025 : 0.05 + b.weight * 0.6));
  const bgeo = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const bmat = new MeshStandardMaterial({ metalness: 0.5, roughness: 0.4, flatShading: true, transparent: true });
  const blocks = new InstancedMesh(bgeo, bmat, N);
  blocks.instanceMatrix.setUsage(DynamicDrawUsage);
  world.add(blocks);
  const kindOf = (i: number) => {
    const o = BLOCK_LIST[i].offset;
    return BLOCK_LIST[i].kind === 'sig' ? 'the boot signature, 55 AA' : BLOCK_LIST[i].kind === 'pad' ? 'zero padding' : o < 0x31 ? (o + 8 > 0x31 ? 'code, then the message' : 'code') : 'the message';
  };
  type Pose = { p: Vector3; s: Vector3; ry: number };
  const P = (x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0): Pose => ({ p: new Vector3(x, y, z), s: new Vector3(sx, sy, sz), ry });
  const ingot = (i: number, lift = 0): Pose => P(((i % 8) - 3.5) * cell + 0.25, lift, (Math.floor(i / 8) - 3.5) * cell, cell * 0.86, heights[i], cell * 0.86);
  const POSES: Record<string, (i: number) => Pose> = {
    // loose ore in a slow cloud over the bench
    ore: (i) => {
      const a = rand(i, 1) * Math.PI * 2;
      const r = 0.7 + rand(i, 2) * 1.5;
      return P(-0.4 + Math.cos(a) * r, 0.75 + rand(i, 3) * 1.35, Math.sin(a) * r * 0.75, cell * 0.6, cell * 0.6, cell * 0.6, a);
    },
    // lines of source beside the editor
    lines: (i) => {
      const row = Math.floor(i / 8);
      const col = i % 8;
      const b = BLOCK_LIST[i];
      return P(-2.2 + col * 0.2 + (b.kind === 'pad' ? 0.35 : 0), 0.35 + (7 - row) * 0.17, -0.6, 0.16, 0.035, 0.12);
    },
    ingot: (i) => ingot(i),
    // at rest: the 512 bytes as one flat, hot billet on the face, 8 by 8 cells of 8 bytes
    slab: (i) => P(((i % 8) - 3.5) * cell + 0.25, 0, (Math.floor(i / 8) - 3.5) * cell, cell * 0.92, 0.075, cell * 0.92),
    disk: (i) => P(2.6 + ((i % 8) - 3.5) * 0.02, 0.6, -2.1 + (Math.floor(i / 8) - 3.5) * 0.02, 0.012, 0.012, 0.012),
    debug: (i) => ingot(i, 0.18 + Math.floor(i / 8) * 0.07),
  };
  const poseFor: Record<string, string> = { forge: 'slab', edit: 'slab', build: 'ingot', boot: 'disk', debug: 'debug', go: 'slab', cli: 'slab', limits: 'slab', get: 'slab' };
  const cur: Pose[] = BLOCK_LIST.map((_, i) => POSES.slab(i));
  const col = BLOCK_LIST.map(() => C.chalk.clone());

  const ring = new Mesh(new RingGeometry(0.11, 0.13, 32), new MeshBasicMaterial({ color: C.crimson, side: DoubleSide, transparent: true, opacity: 0 }));
  ring.rotation.x = -Math.PI / 2;
  world.add(ring);
  const selBox = new LineSegments(new EdgesGeometry(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0)), new LineBasicMaterial({ color: C.amber, transparent: true, opacity: 0 }));
  world.add(selBox);

  // ---- sparks -----------------------------------------------------------------------------------
  const SP = tier === 'full' ? 90 : 48;
  const spPos = new Float32Array(SP * 3);
  const spVel = new Float32Array(SP * 3);
  const spGeo = new BufferGeometry();
  spGeo.setAttribute('position', new BufferAttribute(spPos, 3));
  const sparks = new Points(spGeo, new PointsMaterial({ color: C.amber, size: 0.05, transparent: true, opacity: 0, depthWrite: false }));
  world.add(sparks);
  let sparkT = -1;
  let shake = 0;
  const burst = (at: Vector3) => {
    for (let i = 0; i < SP; i++) {
      spPos.set([at.x + (rand(i, 3) - 0.5) * 0.3, at.y + 0.1, at.z + (rand(i, 4) - 0.5) * 0.3], i * 3);
      const a = rand(i + sparkSeed, 5) * Math.PI * 2;
      const v = 1 + rand(i + sparkSeed, 6) * 2.2;
      spVel.set([Math.cos(a) * v, 2 + rand(i + sparkSeed, 7) * 2.6, Math.sin(a) * v], i * 3);
    }
    sparkSeed += 17;
    spGeo.attributes.position.needsUpdate = true;
    sparkT = 0;
    shake = 1;
  };
  let sparkSeed = 0;

  // ---- the program's Go packages ---------------------------------------------------------------
  const pkgs: Pkg[] = (() => {
    try {
      return JSON.parse(document.getElementById('gobin-data')?.textContent || '[]');
    } catch {
      return [];
    }
  })();
  const shardGeo = new BoxGeometry(1, 1, 1);
  const shardMat = new MeshStandardMaterial({ metalness: 0.4, roughness: 0.45, flatShading: true, transparent: true });
  const shards = new InstancedMesh(shardGeo, shardMat, Math.max(1, pkgs.length));
  shards.instanceMatrix.setUsage(DynamicDrawUsage);
  shards.count = pkgs.length;
  world.add(shards);
  const groups = [...new Set(pkgs.map((p) => p.g))];
  const shardHome = pkgs.map((p) => {
    const gi = groups.indexOf(p.g);
    const inG = pkgs.filter((q) => q.g === p.g);
    const k = inG.indexOf(p);
    const a0 = (gi / groups.length) * Math.PI * 2 + 0.4;
    const a = a0 + (k - (inG.length - 1) / 2) * 0.085;
    const r = 3.25 + (k % 2) * 0.28;
    return { a, r, s: 0.06 + Math.cbrt(p.f) * 0.045 };
  });
  let netView = false;
  let pkgFocus: string | null = null;
  const gobin = document.querySelector<HTMLElement>('[data-gobin]');
  if (gobin) {
    new MutationObserver(() => (netView = gobin.classList.contains('net-view'))).observe(gobin, { attributes: true, attributeFilter: ['class'] });
    gobin.addEventListener('click', (e) => {
      const seg = (e.target as HTMLElement).closest<HTMLElement>('[data-seg]');
      if (seg) pkgFocus = seg.dataset.seg ?? null;
    });
  }

  // ---- CSS3D: the IDE panels in the same space ---------------------------------------------------
  let cssRenderer: CSS3DRenderer | null = null;
  const lifted: { obj: CSS3DObject; el: HTMLElement; home: Comment; key: string; own?: Object3D; ring?: Object3D; loose?: boolean }[] = [];
  // eggs.ts takes a panel off the bench (it falls to the foot of the screen) and puts it back.
  addEventListener('bench:detach', (e) => {
    const l = lifted.find((x) => x.key === (e as CustomEvent<string>).detail);
    if (!l) return;
    l.loose = true;
    cssScene.remove(l.obj);
    l.el.classList.remove('lifted', 'near');
  });
  addEventListener('bench:attach', (e) => {
    const l = lifted.find((x) => x.key === (e as CustomEvent<string>).detail);
    if (!l) return;
    l.loose = false;
    l.el.classList.add('lifted');
    cssScene.add(l.obj);
  });
  const cssScene = new Scene();
  const liftPanels = () => {
    if (tier !== 'full' || cssRenderer) return;
    cssRenderer = new CSS3DRenderer();
    cssRenderer.domElement.className = 'bench-css';
    cssRenderer.setSize(innerWidth, innerHeight);
    stage.append(cssRenderer.domElement);
    document.querySelectorAll<HTMLElement>('[data-lift]').forEach((el) => {
      const key = el.dataset.lift!;
      const place = PLACES[key];
      if (!place) return;
      const home = document.createComment(`bench:${key}`);
      el.before(home);
      el.style.width = `${place.w}px`;
      el.classList.add('lifted');
      const obj = new CSS3DObject(el);
      cssScene.add(obj);
      lifted.push({ obj, el, home, key });
    });
    placePanels();
    document.documentElement.classList.add('bench-lifted');
  };
  // Places an object in a station's shot: screen-pixel offsets from the subject, depth toward the
  // camera, facing it; returns world units per pixel there.
  const inShot = (o: Object3D, st: Station, x: number, y: number, dz: number, ry = 0) => {
    const pxPerUnit = innerHeight / (2 * (st.d - dz) * Math.tan(MathUtils.degToRad(15)));
    const fwd = new Vector3(Math.sin(st.az), 0, Math.cos(st.az));
    const rgt = new Vector3(Math.cos(st.az), 0, -Math.sin(st.az));
    o.position.set(...st.at).addScaledVector(rgt, x / pxPerUnit).addScaledVector(fwd, dz);
    o.position.y -= y / pxPerUnit;
    o.rotation.set(-st.el * 0.85, st.az + ry, 0, 'YXZ');
    return pxPerUnit;
  };
  const placePanels = () => {
    for (const l of lifted) {
      const place = PLACES[l.key];
      l.own ??= new Object3D();
      const ppu = inShot(l.own, STATIONS[place.ch], place.x, place.y, place.dz, place.ry);
      l.own.scale.setScalar(0.95 / ppu);
      const r = RING[l.key];
      if (r) {
        l.ring ??= new Object3D();
        const rp = inShot(l.ring, STATIONS.forge, r.x, r.y, r.dz);
        l.ring.scale.setScalar(r.k / rp);
      }
      l.obj.position.copy(l.own.position);
      l.obj.quaternion.copy(l.own.quaternion);
      l.obj.scale.copy(l.own.scale);
    }
  };
  const dropPanels = () => {
    for (const l of lifted) {
      l.home.replaceWith(l.el);
      l.el.classList.remove('lifted', 'near');
      l.el.style.cssText = '';
    }
    lifted.length = 0;
    cssRenderer?.domElement.remove();
    cssRenderer = null;
    document.documentElement.classList.remove('bench-lifted');
  };
  // Which panel each chapter is about: it is drawn at full strength, the others recede.
  const FOCUS: Record<string, string[]> = { forge: [], edit: ['files', 'editor'], build: ['build'], boot: ['machine'], debug: ['debugger'] };

  // ---- chapters and the camera -------------------------------------------------------------------
  const chapters = [...document.querySelectorAll<HTMLElement>('[data-ch]')].filter((s) => STATIONS[s.dataset.ch!]);
  let tops: number[] = [];
  let heightsCh: number[] = [];
  const measure = () => {
    tops = chapters.map((s) => s.getBoundingClientRect().top + scrollY);
    heightsCh = chapters.map((s) => s.offsetHeight);
  };
  const view = { pos: new Vector3(...camOf(STATIONS.forge)), at: new Vector3(...STATIONS.forge.at) };
  const user = { az: 0, el: 0, zoom: 1 };
  const userGoal = { az: 0, el: 0, zoom: 1 };
  let chapterName = 'forge';
  stage.dataset.ch = 'forge';
  let blendFrom = 'forge';
  let blendTo = 'forge';
  let blendW = 0;
  let lastScroll = scrollY;

  const storyAt = () => {
    if (!chapters.length) return;
    const y = scrollY + innerHeight * 0.5;
    let i = 0;
    while (i < chapters.length - 1 && y >= tops[i + 1]) i++;
    const t = MathUtils.clamp((y - tops[i]) / Math.max(1, heightsCh[i]), 0, 1);
    const HOLD = 0.58;
    const w = tier === 'still' ? 0 : i < chapters.length - 1 && t > HOLD ? smooth((t - HOLD) / (1 - HOLD)) : 0;
    blendFrom = chapters[i].dataset.ch!;
    blendTo = chapters[Math.min(i + 1, chapters.length - 1)].dataset.ch!;
    blendW = w;
    const name = w > 0.5 ? blendTo : blendFrom;
    if (name !== chapterName) {
      chapterName = name;
      dispatchEvent(new CustomEvent('bench:chapter', { detail: name }));
      stage.dataset.ch = name;
    }
  };

  // ---- interaction -------------------------------------------------------------------------------
  const tip = document.querySelector<HTMLElement>('[data-bench-tip]');
  const ray = new Raycaster();
  const ndc = new Vector2();
  let hoverBlock = -1;
  let hoverShard = -1;
  let hoverName = '';
  let pinned = -1;
  let bpBlock = 0;
  let dragging = false;
  let spin = 0; // the drag's angular speed, carried on after release
  let moved = 0;
  let last = { x: 0, y: 0 };
  const pointers = new Map<number, { x: number; y: number }>();
  let pinch = 0;

  const pick = (cx: number, cy: number) => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    blocks.computeBoundingSphere();
    shards.computeBoundingSphere();
    const hits = ray.intersectObjects([blocks, shards, ...pickables], true);
    for (const h of hits) {
      if (h.object === blocks && h.instanceId !== undefined) return { block: h.instanceId, shard: -1, name: '' };
      if (h.object === shards && h.instanceId !== undefined && shards.visible) return { block: -1, shard: h.instanceId, name: '' };
      let o: Object3D | null = h.object;
      while (o && !named.has(o)) o = o.parent;
      if (o && o.visible !== false && (o !== floppy.children[0] || floppy.visible)) return { block: -1, shard: -1, name: named.get(o)! };
    }
    return { block: -1, shard: -1, name: '' };
  };
  const NAMES: Record<string, [string, string]> = {
    anvil: ['The anvil', 'From PyxForge’s mark, modelled in Blender. Click to strike.'],
    hammer: ['The hammer', 'Click to strike.'],
    piece: ['The piece being worked', 'The mark’s crimson. Click to strike it.'],
    floppy: ['boot.bin as a disk', 'QEMU boots the 512 bytes as a disk’s first sector. Click to boot it again.'],
  };
  const showTip = (x: number, y: number, h: string, b: string, t = '') => {
    if (!tip) return;
    tip.hidden = false;
    tip.querySelector('[data-tip-h]')!.textContent = h;
    tip.querySelector('[data-tip-b]')!.textContent = b;
    tip.querySelector('[data-tip-t]')!.textContent = t;
    const r = tip.getBoundingClientRect();
    tip.style.left = `${Math.min(innerWidth - r.width - 12, x + 16)}px`;
    tip.style.top = `${Math.min(innerHeight - r.height - 12, y + 16)}px`;
  };
  const hideTip = () => tip && (tip.hidden = true);
  const describeBlock = (i: number) => {
    const b = BLOCK_LIST[i];
    const ascii = b.bytes.map((x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : '.')).join('');
    return [`0x${hex(0x7c00 + b.offset, 4)} · ${kindOf(i)}`, b.bytes.map((x) => hex(x)).join(' '), ascii] as const;
  };

  // Carrying the hammer: a drag that starts on it lifts it toward the viewer; letting go throws it
  // at the screen (bench:hammer-drop, handled by eggs.ts). A plain click still strikes the anvil.
  let carry: 'no' | 'maybe' | 'yes' = 'no';
  const carryAt = { x: 0, y: 0 };
  let carryBack = 0; // seconds left of the hammer's way home after a throw
  const hammerHome = new Vector3();
  let strikeT = -1; // seconds into a strike, or -1
  let strikes = 0; // strikes still to come in a forge sequence
  let heat = 0;
  const strike = (n = 1) => {
    if (strikeT < 0) strikeT = 0;
    strikes = Math.max(strikes, n);
  };
  addEventListener('bench:forge', () => {
    heat = 1;
    strike(3);
  });
  addEventListener('bench:ip', (e) => {
    const { ip } = (e as CustomEvent<{ ip: number }>).detail;
    const off = ip - 0x7c00;
    if (off >= 0 && off < 512) bpBlock = Math.floor(off / 8);
  });
  const clickName = (name: string) => {
    if (name === 'anvil' || name === 'hammer' || name === 'piece') strike(1);
    if (name === 'floppy') dispatchEvent(new CustomEvent('bench:boot'));
  };

  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic pointers */
    }
    dragging = true;
    moved = 0;
    last = { x: e.clientX, y: e.clientY };
    if (e.pointerType === 'mouse' && pointers.size === 1 && pick(e.clientX, e.clientY).name === 'hammer') carry = 'maybe';
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (dragging && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) userGoal.zoom = MathUtils.clamp(userGoal.zoom * (pinch / d), 0.45, 1.9);
      pinch = d;
      return;
    }
    if (dragging && carry !== 'no') {
      moved += Math.abs(e.clientX - last.x) + Math.abs(e.clientY - last.y);
      last = { x: e.clientX, y: e.clientY };
      if (carry === 'maybe' && moved > 10) {
        carry = 'yes';
        hammerHome.copy(hammerPivot.position);
        stage.classList.add('carrying');
      }
      carryAt.x = e.clientX;
      carryAt.y = e.clientY;
      hideTip();
      return;
    }
    if (dragging) {
      const dx = e.clientX - last.x;
      const dy = e.clientY - last.y;
      moved += Math.abs(dx) + Math.abs(dy);
      last = { x: e.clientX, y: e.clientY };
      // touch turns the bench sideways only, so the page still scrolls; a mouse turns it freely
      userGoal.az -= dx * 0.006;
      spin = -dx * 0.006 * 0.6;
      if (e.pointerType !== 'touch') userGoal.el = MathUtils.clamp(userGoal.el + dy * 0.005, -0.5, 1.15);
      canvas.style.cursor = 'grabbing';
      hideTip();
      return;
    }
    const h = pick(e.clientX, e.clientY);
    hoverBlock = h.block;
    hoverShard = h.shard;
    hoverName = h.name;
    if (h.block >= 0) {
      const [hd, bytes, ascii] = describeBlock(h.block);
      showTip(e.clientX, e.clientY, hd, bytes, ascii);
    } else if (h.shard >= 0) {
      const p = pkgs[h.shard];
      showTip(e.clientX, e.clientY, p.n, `${p.f} Go file${p.f === 1 ? '' : 's'} · ${p.t}`, p.net ? 'may use the network' : '');
    } else if (h.name) {
      showTip(e.clientX, e.clientY, ...NAMES[h.name]);
    } else hideTip();
    canvas.style.cursor = h.block >= 0 || h.shard >= 0 || h.name ? 'pointer' : 'grab';
  });
  const up = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = 0;
    if (!dragging || pointers.size) return;
    dragging = false;
    canvas.style.cursor = 'grab';
    if (carry === 'yes') {
      carry = 'no';
      stage.classList.remove('carrying');
      carryBack = 0.7;
      dispatchEvent(new CustomEvent('bench:hammer-drop', { detail: { x: e.clientX, y: e.clientY } }));
      engaged();
      return;
    }
    carry = 'no';
    if (moved < 5) {
      const h = pick(e.clientX, e.clientY);
      if (h.block >= 0) {
        pinned = pinned === h.block ? -1 : h.block;
        if (chapterName === 'debug') {
          const off = BLOCK_LIST[h.block].offset;
          dispatchEvent(new CustomEvent('bench:breakpoint-block', { detail: off }));
        }
      } else if (h.shard >= 0) {
        const p = pkgs[h.shard];
        pkgFocus = p.g;
        document.getElementById(`gb-${p.g}`)?.click();
      } else if (h.name) clickName(h.name);
      else pinned = -1;
    } else engaged();
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => {
    if (!dragging) hideTip();
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey) return; // the wheel scrolls the page; Ctrl+wheel (and trackpad pinch) zooms
      e.preventDefault();
      userGoal.zoom = MathUtils.clamp(userGoal.zoom * Math.exp(e.deltaY * 0.002), 0.45, 1.9);
      engaged();
    },
    { passive: false },
  );
  let wasEngaged = false;
  const engaged = () => {
    if (!wasEngaged) {
      wasEngaged = true;
      document.documentElement.classList.add('bench-engaged');
    }
  };

  // HUD: chapter rail, zoom, reset, and keyboard turning on its view button.
  const hud = document.querySelector<HTMLElement>('[data-bench-hud]');
  hud?.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-hud]');
    if (!t) return;
    const a = t.dataset.hud;
    if (a === 'in') userGoal.zoom = Math.max(0.45, userGoal.zoom / 1.2);
    if (a === 'out') userGoal.zoom = Math.min(1.9, userGoal.zoom * 1.2);
    if (a === 'reset') Object.assign(userGoal, { az: 0, el: 0, zoom: 1 });
  });
  hud?.querySelector('[data-hud="view"]')?.addEventListener('keydown', (e) => {
    const k = (e as KeyboardEvent).key;
    const turns: Record<string, () => void> = {
      ArrowLeft: () => (userGoal.az += 0.15),
      ArrowRight: () => (userGoal.az -= 0.15),
      ArrowUp: () => (userGoal.el = Math.min(1.15, userGoal.el + 0.1)),
      ArrowDown: () => (userGoal.el = Math.max(-0.5, userGoal.el - 0.1)),
      '+': () => (userGoal.zoom = Math.max(0.45, userGoal.zoom / 1.15)),
      '=': () => (userGoal.zoom = Math.max(0.45, userGoal.zoom / 1.15)),
      '-': () => (userGoal.zoom = Math.min(1.9, userGoal.zoom * 1.15)),
      '0': () => Object.assign(userGoal, { az: 0, el: 0, zoom: 1 }),
      Enter: () => strike(1),
      // (B, the hammer egg, is heard page-wide in eggs.ts)
      ' ': () => strike(1),
    };
    if (turns[k]) {
      e.preventDefault();
      turns[k]();
    }
  });

  // ---- sizing ----------------------------------------------------------------------------------
  const resize = () => {
    const w = innerWidth;
    const h = innerHeight;
    renderer.setSize(w, h, false);
    cssRenderer?.setSize(w, h);
    camera.aspect = w / h;
    // Narrow screens frame the bench from further back so it fits behind the copy.
    camera.fov = w < 760 ? 40 : 30;
    frameShift = w >= 960 ? 0.19 : 0;
    distK = 1;
    if (stageBox) {
      const r = stageBox.getBoundingClientRect();
      const top = r.top + scrollY;
      const sh = Math.max(220, r.height);
      // the screen y of the stage's middle when the page is at its top
      stageOffset = h / 2 - (top + sh / 2);
      // fit a sphere about the anvil and hammer (radius ~3.1 world units) into the stage's height,
      // and into its width on narrow screens
      const half = MathUtils.degToRad(camera.fov / 2);
      const byH = 2.35 / Math.sin(Math.atan(Math.tan(half) * (sh / h)));
      const byW = 3.0 / Math.sin(Math.atan(Math.tan(half) * camera.aspect * ((Math.min(w, 1240) * 0.7) / w)));
      STATIONS.forge.d = Math.max(byH, w < 760 ? byW : 0);
      STATIONS.forge.at[1] = anvilCentreY;
      // the fog starts behind the anvil wherever the camera stands, so it never greys the object
      (scene.fog as Fog).near = STATIONS.forge.d + 4;
      (scene.fog as Fog).far = STATIONS.forge.d + 30;
    }
    camera.updateProjectionMatrix();
    measure();
    if (tier === 'full' && w < 1100) dropPanels();
    else if (tier === 'full') {
      liftPanels();
      placePanels();
    }
  };
  addEventListener('resize', resize);
  // the headline's real height arrives with its font, and moves the stage
  document.fonts?.ready.then(resize);
  const ro = new ResizeObserver(() => measure());
  ro.observe(document.body);
  resize();

  // ---- the frame ---------------------------------------------------------------------------------
  const tmp = new Object3D();
  const right = new Vector3();
  const look = new Vector3();
  const v = new Vector3();
  const camFrom = new Vector3();
  const camTo = new Vector3();
  const atFrom = new Vector3();
  const atTo = new Vector3();
  // Annotations: each label's leader ends on its object, projected from the scene every frame.
  const leaders = [...document.querySelectorAll<SVGLineElement>('[data-leader]')].map((line) => ({
    line,
    label: document.querySelector<HTMLElement>(`[data-call="${line.dataset.leader}"]`),
    key: line.dataset.leader!,
  }));
  const lp = new Vector3();
  const hb = new Box3();
  const drawLeaders = () => {
    const boxes = leaders.map((l) => l.label?.getBoundingClientRect());
    leaders.forEach((l, i) => {
      const b = boxes[i];
      if (!b || !b.width) return;
      if (l.key === 'billet') lp.set(-0.35, 0.1, 0.55);
      else {
        hb.setFromObject(hammer);
        if (hb.isEmpty()) return; // the model has not arrived yet
        hb.getCenter(lp);
      }
      lp.project(camera);
      const x2 = (lp.x * 0.5 + 0.5) * innerWidth;
      const y2 = (-lp.y * 0.5 + 0.5) * innerHeight;
      const right = l.key === 'billet';
      const x1 = right ? b.right + 14 : b.left - 14;
      const y1 = b.top + 8;
      l.line.setAttribute('x1', x1.toFixed(1));
      l.line.setAttribute('y1', y1.toFixed(1));
      l.line.setAttribute('x2', x2.toFixed(1));
      l.line.setAttribute('y2', y2.toFixed(1));
    });
  };

  // The camera leans a little toward a mouse pointer, so the bench answers before it is touched.
  const par = { x: 0, y: 0, gx: 0, gy: 0 };
  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      par.gx = e.clientX / innerWidth - 0.5;
      par.gy = e.clientY / innerHeight - 0.5;
    },
    { passive: true },
  );
  let t0 = performance.now();
  let raf = 0;
  let frames = 0;
  let slowSince = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - t0) / 1000);
    t0 = now;
    // Reduced motion: no idle drift; the bench holds still until the visitor moves it.
    const sec = tier === 'still' ? 0 : now / 1000;
    storyAt();

    // Scrolling hands the camera back to the story.
    const scrolled = Math.abs(scrollY - lastScroll);
    lastScroll = scrollY;
    if (scrolled > 0.5 && !dragging) {
      const k = Math.pow(0.9, scrolled / 8);
      userGoal.az *= k;
      userGoal.el *= k;
      userGoal.zoom = 1 + (userGoal.zoom - 1) * k;
    }
    const ease = 1 - Math.pow(0.0009, dt);
    user.az += (userGoal.az - user.az) * ease;
    user.el += (userGoal.el - user.el) * ease;
    user.zoom += (userGoal.zoom - user.zoom) * ease;

    // the drag's spin carries on a little after release
    if (!dragging && Math.abs(spin) > 0.0002) {
      userGoal.az += spin;
      spin *= Math.pow(0.9, dt * 60);
    }
    // the opening's frame offset fades out as the story leaves the forge
    const forgeW = blendFrom === 'forge' ? 1 - blendW : blendTo === 'forge' ? blendW : 0;
    const vo = stageOffset * forgeW;
    if (Math.abs(vo - viewOffsetNow) > 0.25) {
      viewOffsetNow = vo;
      const w = innerWidth;
      const h = innerHeight;
      if (Math.abs(vo) < 0.5) camera.clearViewOffset();
      // a positive y starts the view lower, which lifts the subject toward the stage above centre
      else camera.setViewOffset(w, h, 0, vo, w, h);
    }

    // camera: blend the two stations, then orbit the visitor's offset about the target
    const A = STATIONS[blendFrom];
    const B = STATIONS[blendTo];
    camFrom.set(...camOf(A));
    camTo.set(...camOf(B));
    atFrom.set(...A.at);
    atTo.set(...B.at);
    const goalAt = atFrom.lerp(atTo, blendW);
    const goalPos = camFrom.lerp(camTo, blendW);
    const k = tier === 'still' ? 1 : 1 - Math.pow(0.004, dt);
    view.at.lerp(goalAt, k);
    view.pos.lerp(goalPos, k);
    v.copy(view.pos).sub(view.at);
    const r = v.length() * user.zoom * distK;
    if (tier !== 'still') {
      par.x += (par.gx - par.x) * ease * 0.6;
      par.y += (par.gy - par.y) * ease * 0.6;
    }
    let az = Math.atan2(v.x, v.z) + user.az - par.x * 0.1;
    let el = Math.asin(MathUtils.clamp(v.y / v.length(), -1, 1)) + user.el + par.y * 0.05;
    el = MathUtils.clamp(el, -0.2, 1.45);
    camera.position.set(view.at.x + r * Math.cos(el) * Math.sin(az), view.at.y + r * Math.sin(el), view.at.z + r * Math.cos(el) * Math.cos(az));
    // the hammer's ring shakes the view a little
    if (shake > 0) {
      camera.position.x += Math.sin(sec * 90) * 0.02 * shake;
      shake = Math.max(0, shake - dt * 4);
    }
    // Frame the subject right of centre on wide screens, where the copy holds the left: look at a
    // point to the subject's left (works for the CSS3D panels too, unlike a view offset).
    // The opening holds the anvil dead centre, framed by the headline; the shift grows in as the
    // story leaves the forge.
    const shiftNow = frameShift * (blendFrom === 'forge' ? smooth(blendW) : 1);
    if (shiftNow > 0) {
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      camera.lookAt(view.at);
      camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      const span = 2 * r * Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
      look.copy(view.at).addScaledVector(right, -span * shiftNow);
      camera.lookAt(look);
    } else camera.lookAt(view.at);

    // the piece and the spark
    const inForge = blendFrom === 'forge' ? 1 - blendW : 0;
    piece.position.set(-0.3, 1.35 + Math.sin(sec * 1.2) * 0.08, 0);
    piece.rotation.y = sec * 0.6;
    piece.scale.setScalar(0.4 + 0.6 * Math.max(inForge, chapterName === 'get' ? 1 : 0.35));
    spark.position.set(-0.3 + Math.cos(sec * 1.7) * 0.7, 1.55 + Math.sin(sec * 2.3) * 0.15, Math.sin(sec * 1.7) * 0.7);
    spark.rotation.y = sec * 2;

    // hammer: a strike is up (0.35 s), down (0.12 s), rest (0.3 s)
    if (strikeT >= 0) {
      strikeT += dt;
      const up = 0.32;
      const down = 0.12;
      if (strikeT < up) hammerPivot.rotation.z = MathUtils.lerp(HAMMER_REST, HAMMER_UP, smooth(strikeT / up));
      else if (strikeT < up + down) hammerPivot.rotation.z = MathUtils.lerp(HAMMER_UP, HAMMER_HIT, Math.pow((strikeT - up) / down, 2));
      else {
        if (hammerPivot.rotation.z !== HAMMER_HIT) {
          hammerPivot.rotation.z = HAMMER_HIT;
          burst(new Vector3(0.3, 0.05, 0));
          heat = Math.max(heat, 0.6);
        }
        if (strikeT > up + down + 0.18) {
          strikes = Math.max(0, strikes - 1);
          strikeT = strikes > 0 ? 0 : -1;
          if (strikeT < 0) hammerPivot.rotation.z = HAMMER_REST;
        }
      }
    } else if (carry !== 'yes' && carryBack === 0) hammerPivot.rotation.z += (HAMMER_REST - hammerPivot.rotation.z) * ease;
    if (carry === 'yes') {
      // held up toward the viewer under the pointer, head first, swaying with the hand
      const r2 = renderer.domElement.getBoundingClientRect();
      ndc.set(((carryAt.x - r2.left) / r2.width) * 2 - 1, -((carryAt.y - r2.top) / r2.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const goal = ray.ray.at(4.2, v.clone());
      hammerPivot.position.lerp(goal.addScaledVector(camera.up, -1.1), 1 - Math.pow(0.0005, dt));
      hammerPivot.quaternion.slerp(camera.quaternion.clone().multiply(new Quaternion().setFromEuler(new Euler(-0.55, 0, 0.35 + Math.sin(sec * 3) * 0.05))), 1 - Math.pow(0.002, dt));
      hammerPivot.visible = true;
    } else if (carryBack > 0) {
      carryBack = Math.max(0, carryBack - dt);
      const k = 1 - Math.pow(0.001, dt);
      hammerPivot.position.lerp(hammerHome, k);
      hammerPivot.quaternion.slerp(new Quaternion().setFromEuler(new Euler(0, 0, HAMMER_REST)), k);
      if (carryBack === 0) {
        hammerPivot.position.copy(hammerHome);
        hammerPivot.rotation.set(0, 0, HAMMER_REST);
      }
    }
    anvil.position.x = shake > 0 ? Math.sin(sec * 70) * 0.015 * shake : 0;
    // The hammer belongs to the forge: it steps out of the shots that look back across it.
    const hammerOn = ['forge', 'build', 'go', 'cli', 'limits', 'get'].includes(blendW > 0.5 ? blendTo : blendFrom);
    hammerPivot.visible = hammerOn || strikeT >= 0 || carry === 'yes' || carryBack > 0;
    piece.visible = spark.visible = false;
    heat = Math.max(chapterName === 'forge' ? 0.92 : chapterName === 'build' ? 0.28 : 0, heat - dt * 0.14);
    glow.intensity = heat * 7;
    bmat.emissive.copy(C.crimson).multiplyScalar(heat * 0.3);

    // sparks
    const sm = sparks.material as PointsMaterial;
    if (sparkT >= 0) {
      sparkT += dt;
      for (let i = 0; i < SP; i++) {
        spVel[i * 3 + 1] -= 9 * dt;
        spPos[i * 3] += spVel[i * 3] * dt;
        spPos[i * 3 + 1] += spVel[i * 3 + 1] * dt;
        spPos[i * 3 + 2] += spVel[i * 3 + 2] * dt;
      }
      spGeo.attributes.position.needsUpdate = true;
      sm.opacity = Math.max(0, 1 - sparkT / 0.9);
      if (sparkT > 0.9) sparkT = -1;
    } else sm.opacity = 0;

    // bytes: blend the chapter poses, staggered in byte order so the ingot assembles
    const pa = POSES[poseFor[blendFrom]];
    const pb = POSES[poseFor[blendTo]];
    const bk = tier === 'still' ? 1 : 1 - Math.pow(0.002, dt);
    for (let i = 0; i < N; i++) {
      const wi = MathUtils.clamp(blendW * 1.6 - (i / N) * 0.6, 0, 1);
      const a = pa(i);
      const b = pb(i);
      const goal = { p: a.p.lerp(b.p, smooth(wi)), s: a.s.lerp(b.s, smooth(wi)), ry: MathUtils.lerp(a.ry, b.ry, wi) };
      if (poseFor[chapterName] === 'ore') goal.p.y += Math.sin(sec * 0.8 + i) * 0.06;
      const lift = i === hoverBlock || i === pinned ? 0.06 : 0;
      cur[i].p.lerp(goal.p.add(new Vector3(0, lift, 0)), bk);
      cur[i].s.lerp(goal.s, bk);
      cur[i].ry += (goal.ry - cur[i].ry) * bk;
      tmp.position.copy(cur[i].p);
      tmp.scale.copy(cur[i].s);
      tmp.rotation.set(0, cur[i].ry, 0);
      tmp.updateMatrix();
      blocks.setMatrixAt(i, tmp.matrix);
      const b0 = BLOCK_LIST[i];
      const c = col[i];
      const goalC = b0.kind === 'sig' ? C.amber : b0.kind === 'pad' ? C.pad : chapterName === 'debug' && i === bpBlock ? C.crimson : chapterName === 'edit' ? C.chalk : C.steel.clone().lerp(C.crimson, heat);
      c.lerp(goalC, bk);
      if (i === hoverBlock || i === pinned) blocks.setColorAt(i, c.clone().lerp(C.amber, 0.45));
      else blocks.setColorAt(i, c);
    }
    blocks.instanceMatrix.needsUpdate = true;
    if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;
    bmat.opacity = chapterName === 'edit' ? 0.85 : 1;
    const ringOn = chapterName === 'debug' ? 1 : 0;
    const rb = cur[bpBlock];
    ring.position.set(rb.p.x, rb.p.y + rb.s.y + 0.02, rb.p.z);
    (ring.material as MeshBasicMaterial).opacity += (ringOn - (ring.material as MeshBasicMaterial).opacity) * ease;
    const sb = pinned >= 0 ? cur[pinned] : null;
    (selBox.material as LineBasicMaterial).opacity = sb ? 0.9 : 0;
    if (sb) {
      selBox.position.copy(sb.p);
      selBox.scale.set(sb.s.x * 1.12, sb.s.y + 0.02, sb.s.z * 1.12);
    }

    // the disk shows in boot
    const diskOn = blendFrom === 'boot' || blendTo === 'boot';
    floppy.visible = ready && diskOn;
    if (floppy.visible) {
      const w = blendFrom === 'boot' ? 1 - blendW : blendW;
      floppy.position.set(2.6, 0.45 + (1 - w) * 0.6, -2.1);
      floppy.rotation.set(1.22, STATIONS.boot.az + Math.sin(sec * 0.6) * 0.35, 0, 'YXZ');
      floppy.scale.setScalar(Math.max(0.001, w * 0.55));
    }

    // packages in the "go" chapter and after: a ring of shards around the bench
    const goW = blendFrom === 'go' ? 1 - (blendTo !== 'go' ? blendW : 0) : blendTo === 'go' ? blendW : 0;
    shards.visible = goW > 0.01 && pkgs.length > 0;
    if (shards.visible) {
      for (let i = 0; i < pkgs.length; i++) {
        const h0 = shardHome[i];
        const a = h0.a + sec * 0.05;
        const focus = pkgFocus && pkgs[i].g === pkgFocus ? 1 : 0;
        const hov = i === hoverShard ? 1 : 0;
        const rr = h0.r * (0.4 + 0.6 * goW) - focus * 0.5;
        // a billet per package, standing on the floor, its height its size, facing along the orbit
        const s0 = h0.s * goW * (1 + hov * 0.3 + focus * 0.2);
        const tall = s0 * 3.2 + focus * 0.25;
        tmp.position.set(-0.4 + Math.cos(a) * rr, minor.position.y + tall / 2, Math.sin(a) * rr * 0.82);
        tmp.rotation.set(0, -a, 0);
        tmp.scale.set(s0 * 1.6, tall, s0);
        tmp.updateMatrix();
        shards.setMatrixAt(i, tmp.matrix);
        const c = pkgs[i].net ? C.amber : focus ? C.crimson : netView ? C.pad : C.steel;
        shards.setColorAt(i, hov ? c.clone().lerp(C.chalk, 0.4) : c);
      }
      shards.instanceMatrix.needsUpdate = true;
      if (shards.instanceColor) shards.instanceColor.needsUpdate = true;
      shardMat.opacity = Math.min(1, goW * 1.4);
    }

    // panels: from the forge's half-ring to their own places as the story leaves the forge
    const fromRing = blendFrom === 'forge' ? 1 - smooth(blendW) : 0;
    for (const l of lifted) {
      if (!l.own) continue;
      const k = l.ring ? fromRing : 0;
      if (l.ring && k > 0) {
        l.obj.position.lerpVectors(l.own.position, l.ring.position, k);
        l.obj.quaternion.slerpQuaternions(l.own.quaternion, l.ring.quaternion, k);
        l.obj.scale.lerpVectors(l.own.scale, l.ring.scale, k);
      } else {
        l.obj.position.copy(l.own.position);
        l.obj.quaternion.copy(l.own.quaternion);
        l.obj.scale.copy(l.own.scale);
      }
    }
    // panels: the chapter's own at full strength, the rest recede
    if (lifted.length) {
      const on = FOCUS[chapterName] ?? [];
      for (const l of lifted) if (!l.loose) l.el.classList.toggle('near', on.includes(l.key));
    }

    // the opening's annotations: leaders from each label to the billet and the hammer head
    if (leaders.length && forgeW > 0.5) drawLeaders();

    renderer.render(scene, camera);
    if (cssRenderer) cssRenderer.render(cssScene, camera);

    // Quality: if frames stay slow for two seconds, drop the pixel ratio once.
    frames++;
    if (dt > 1 / 34) {
      if (!slowSince) slowSince = now;
      else if (now - slowSince > 2000 && dpr > 1) {
        dpr = 1;
        renderer.setPixelRatio(1);
        resize();
      }
    } else slowSince = 0;
  };

  // Only draw while the page is visible.
  const vis = () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) {
      t0 = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };
  document.addEventListener('visibilitychange', vis);
  vis();
  stage.classList.add('has-bench');
  dispatchEvent(new CustomEvent('bench:chapter', { detail: chapterName }));

  // The other dimension (eggs.ts): inside the machine, everything is drawn as amber phosphor
  // wireframe on a darker ground; coming back restores every material.
  const phosphor = new Color('#ffb54d');
  const wireMats = new Map<Material, Material>();
  const wireOf = (m: Material) => {
    let w = wireMats.get(m);
    if (!w) {
      w = new MeshBasicMaterial({ color: phosphor, wireframe: true, transparent: true, opacity: 0.75 });
      wireMats.set(m, w);
    }
    return w;
  };
  const setDimension = (d: string) => {
    scene.traverse((o) => {
      const m = o as Mesh;
      if (m.userData.keep) {
        m.visible = d !== 'phosphor';
        return;
      }
      if (m.isMesh) {
        if (d === 'phosphor') {
          if (!m.userData.mat) m.userData.mat = m.material;
          m.material = Array.isArray(m.userData.mat) ? (m.userData.mat as Material[]).map(wireOf) : wireOf(m.userData.mat as Material);
        } else if (m.userData.mat) {
          m.material = m.userData.mat;
          delete m.userData.mat;
        }
      }
      const ls = o as LineSegments;
      if ((ls as unknown as { isLineSegments?: boolean }).isLineSegments) {
        // edge materials are shared, so their own colour is kept on the material, not the line
        const lm = ls.material as LineBasicMaterial;
        if (!lm.userData.col) lm.userData.col = lm.color.clone();
        lm.color.copy(d === 'phosphor' ? phosphor : (lm.userData.col as Color));
      }
    });
    (scene.fog as Fog).color.set(d === 'phosphor' ? '#0d0904' : C.ink);
  };
  addEventListener('bench:dimension', (e) => setDimension((e as CustomEvent<string>).detail));
  if (document.documentElement.dataset.dim === 'phosphor') setDimension('phosphor');

  // debug: a block click sets a breakpoint on the first instruction that starts in it
  addEventListener('bench:breakpoint-block', (e) => {
    const off = (e as CustomEvent<number>).detail;
    const rows = [...document.querySelectorAll<HTMLElement>('#debugger [data-at]')];
    const hit = rows.map((r) => Number(r.dataset.at)).find((a) => a - 0x7c00 >= off && a - 0x7c00 < off + 8);
    if (hit !== undefined) dispatchEvent(new CustomEvent('bench:breakpoint', { detail: hit }));
  });

  return {
    destroy() {
      cancelAnimationFrame(raf);
      dropPanels();
      renderer.dispose();
      ro.disconnect();
    },
  };
}
