// The forge scene. The example boot sector's 512 bytes as 64 instanced blocks (8 bytes each,
// height from their byte sum) worked on PyxForge's anvil, extruded from the mark's own outline.
// Four states follow the plate's steps:
//   edit   blocks laid out like lines of source, unbuilt (translucent)
//   build  they fly onto the anvil in byte order, hot, and cool into an ingot
//   boot   the ingot at rest; the signature block (55 AA) lit amber
//   debug  rows lifted apart; block 0 (0x7C00, FA: cli) marked as the breakpoint
// Orthographic, so it reads as a technical drawing. Renders only while visible; one draw call
// for the blocks; disposes everything when the page goes.
import {
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  DynamicDrawUsage,
  EdgesGeometry,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  OrthographicCamera,
  Points,
  PointsMaterial,
  Quaternion,
  RingGeometry,
  MeshBasicMaterial,
  Scene,
  Shape,
  Vector3,
  WebGLRenderer,
  DoubleSide,
} from 'three';
import { BLOCK_LIST } from '../lib/bootbin';
import type { Step } from './forge-steps';

const css = (name: string, fb: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fb;

// The anvil profile from PyxForge's mark (internal/ui/brand), in SVG units.
function anvilShape(scale: number, cx: number, cy: number) {
  const p = (x: number, y: number): [number, number] => [(x - cx) * scale, -(y - cy) * scale];
  const s = new Shape();
  const m = (x: number, y: number) => s.moveTo(...p(x, y));
  const l = (x: number, y: number) => s.lineTo(...p(x, y));
  const c = (a: number, b: number, d: number, e: number, x: number, y: number) => {
    const [x1, y1] = p(a, b);
    const [x2, y2] = p(d, e);
    const [x3, y3] = p(x, y);
    s.bezierCurveTo(x1, y1, x2, y2, x3, y3);
  };
  m(40, 118); l(98, 104); l(216, 104); l(216, 132); l(178, 132);
  c(164, 132, 154, 142, 154, 156); l(154, 166); l(188, 180); l(188, 204);
  l(68, 204); l(68, 180); l(102, 166); l(102, 156);
  c(102, 144, 94, 136, 82, 134); c(66, 131, 52, 126, 40, 118);
  return s;
}

interface Pose {
  p: Vector3;
  q: Quaternion;
  s: Vector3;
}

export function mount(root: HTMLElement, { animate }: { animate: boolean }) {
  const host = root.querySelector<HTMLElement>('[data-stage]');
  if (!host) return;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch {
    return; // no WebGL: the byte map stays
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.appendChild(renderer.domElement);

  const C = {
    chalk: new Color(css('--chalk', '#ece9e2')),
    crimson: new Color(css('--crimson', '#d2475a')),
    amber: new Color(css('--amber', '#d9a05b')),
    steel: new Color('#d8d2c7'),
    pad: new Color('#4a4239'),
    hot: new Color('#ff7a3d'),
    ink: new Color('#1c1916'),
  };

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, -50, 50);
  // A true isometric view: 45 degrees around, arctan(1/sqrt 2) down.
  const ISO = new Vector3(1, 0.82, 1).normalize().multiplyScalar(10);
  camera.position.copy(ISO);
  camera.lookAt(0, -0.55, 0);

  const world = new Group();
  scene.add(world);

  // ---- anvil -------------------------------------------------------------------------------
  // Scaled so the anvil's flat face (x 98..216 in the mark) carries the 8 by 8 ingot, centred on it.
  const SC = 0.028;
  const anvilGeo = new ExtrudeGeometry(anvilShape(SC, 157, 104), { depth: 3.5, bevelEnabled: false, curveSegments: 6 });
  anvilGeo.translate(0, 0, -1.75);
  // Low-poly, flat-shaded faces a few steps above the ground (so its planes read as a forged
  // object, not a void), with hairline edges that keep it a technical drawing. The ingot of
  // bytes still carries the colour.
  const anvil = new Mesh(anvilGeo, new MeshStandardMaterial({ color: new Color('#5a5047'), metalness: 0.15, roughness: 0.8, flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  anvil.add(new LineSegments(new EdgesGeometry(anvilGeo, 20), new LineBasicMaterial({ color: C.chalk, transparent: true, opacity: 0.38 })));
  anvil.rotation.y = Math.PI / 2; // horn points left in the view
  world.add(anvil);
  const TOP = 0; // the anvil's face is y = 0 after the translate above

  // ---- blocks ------------------------------------------------------------------------------
  const N = BLOCK_LIST.length;
  const cell = 0.39;
  const size = cell * 0.86;
  const heights = BLOCK_LIST.map((b) => (b.kind === 'sig' ? 0.34 : b.kind === 'pad' ? 0.05 : 0.09 + b.weight * 1.25));
  const geo = new BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0); // grow up from the face
  const mat = new MeshStandardMaterial({ metalness: 0.45, roughness: 0.42, flatShading: true, transparent: true });
  const blocks = new InstancedMesh(geo, mat, N);
  blocks.instanceMatrix.setUsage(DynamicDrawUsage);
  world.add(blocks);

  const slabX = (i: number) => ((i % 8) - 3.5) * cell;
  const slabZ = (i: number) => (Math.floor(i / 8) - 3.5) * cell;
  const rand = (i: number, k: number) => {
    const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  // Edit: rows of "source" floating above, left-aligned like lines of code; code rows longer.
  const editPose = (i: number): Pose => {
    const line = Math.floor(i / 8);
    const col = i % 8;
    const b = BLOCK_LIST[i];
    const indent = b.kind === 'pad' ? 0.6 : 0;
    return {
      p: new Vector3(-1.5 + col * 0.34 + indent, 2.1 + (rand(i, 1) - 0.5) * 0.08, -1.45 + line * 0.42),
      q: new Quaternion(),
      s: new Vector3(size * 0.62, 0.06, size * 0.62),
    };
  };
  const slabPose = (i: number, lift = 0): Pose => ({
    p: new Vector3(slabX(i), TOP + lift, slabZ(i)),
    q: new Quaternion(),
    s: new Vector3(size, heights[i], size),
  });
  const debugPose = (i: number): Pose => {
    const row = Math.floor(i / 8);
    return slabPose(i, 0.35 + row * 0.1 + (i === 0 ? 0.45 : 0));
  };
  const poses: Record<Step, (i: number) => Pose> = { edit: editPose, build: (i) => slabPose(i), boot: (i) => slabPose(i), debug: debugPose };

  const colorFor = (step: Step, i: number, heat: number) => {
    const b = BLOCK_LIST[i];
    if (step === 'edit') return C.chalk;
    if (b.kind === 'sig') return step === 'build' ? C.pad : C.amber;
    if (b.kind === 'pad') return C.pad;
    if (step === 'debug' && i === 0) return C.crimson;
    if (step === 'build') return C.steel.clone().lerp(C.hot, heat);
    return C.steel;
  };

  // Current and target state per instance.
  const cur: Pose[] = BLOCK_LIST.map((_, i) => editPose(i));
  const col = BLOCK_LIST.map(() => C.chalk.clone());
  let step: Step = (root.dataset.step as Step) ?? 'boot';
  let since = 0; // seconds in the current step
  const delay = (i: number) => (step === 'build' ? i * 0.018 : step === 'edit' ? (N - i) * 0.006 : Math.floor(i / 8) * 0.03);

  // The breakpoint marker: a ring over block 0 in debug.
  const ring = new Mesh(new RingGeometry(0.3, 0.34, 48), new MeshBasicMaterial({ color: C.crimson, side: DoubleSide, transparent: true, opacity: 0 }));
  ring.rotation.x = -Math.PI / 2;
  world.add(ring);

  // Sparks: one short burst when the ingot is struck at the end of the build, nothing else.
  const SP = 48;
  const spPos = new Float32Array(SP * 3);
  const spVel = new Float32Array(SP * 3);
  const spGeo = new BufferGeometry();
  spGeo.setAttribute('position', new BufferAttribute(spPos, 3));
  const sparks = new Points(spGeo, new PointsMaterial({ color: C.amber, size: 0.05, transparent: true, opacity: 0, depthWrite: false }));
  world.add(sparks);
  let sparkT = -1;
  const strike = () => {
    for (let i = 0; i < SP; i++) {
      spPos.set([(rand(i, 3) - 0.5) * 2.4, 0.35, (rand(i, 4) - 0.5) * 2.4], i * 3);
      const a = rand(i, 5) * Math.PI * 2;
      spVel.set([Math.cos(a) * (0.6 + rand(i, 6)), 1.6 + rand(i, 7) * 1.6, Math.sin(a) * (0.6 + rand(i, 6))], i * 3);
    }
    sparkT = 0;
  };

  scene.add(new AmbientLight(0xffffff, 0.7));
  const key = new DirectionalLight(new Color('#fff1e0'), 2.1);
  key.position.set(4, 8, 3);
  scene.add(key);
  const rim = new DirectionalLight(new Color('#a9c2cf'), 0.7);
  rim.position.set(-6, 3, -5);
  scene.add(rim);

  // Pointer: a few degrees of parallax, eased. No cursor-following beyond that.
  let tx = 0, ax = 0;
  const onMove = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
  };
  if (animate) host.parentElement?.addEventListener('pointermove', onMove, { passive: true });

  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const viewH = 6.9;
    camera.left = (-viewH * w) / h / 2;
    camera.right = (viewH * w) / h / 2;
    camera.top = viewH / 2;
    camera.bottom = -viewH / 2;
    camera.updateProjectionMatrix();
    dirty = true;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  const m4 = new Matrix4();
  const tmp = new Object3D();
  const k = (dt: number, rate: number) => 1 - Math.exp(-rate * dt);
  let visible = true, raf = 0, last = performance.now(), dirty = true;

  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    since += dt;
    let moving = false;
    const heat = step === 'build' ? Math.max(0, 1 - Math.max(0, since - 1.6) / 1.8) : 0;
    for (let i = 0; i < N; i++) {
      const target = poses[step](i);
      const go = animate ? (since > delay(i) ? k(dt, 7) : 0) : 1;
      const c = cur[i];
      c.p.lerp(target.p, go);
      c.q.slerp(target.q, go);
      c.s.lerp(target.s, go);
      col[i].lerp(colorFor(step, i, heat), animate ? k(dt, 5) : 1);
      if (c.p.distanceToSquared(target.p) > 1e-6 || c.s.distanceToSquared(target.s) > 1e-6) moving = true;
      m4.compose(c.p, c.q, c.s);
      blocks.setMatrixAt(i, m4);
      blocks.setColorAt(i, col[i]);
    }
    blocks.instanceMatrix.needsUpdate = true;
    if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;
    const editness = step === 'edit' ? 1 : 0;
    mat.opacity += (1 - editness * 0.45 - mat.opacity) * (animate ? k(dt, 6) : 1);
    if (heat > 0) moving = true;

    // The ring rides above block 0 in debug.
    const rTarget = step === 'debug' ? 1 : 0;
    const rm = ring.material as MeshBasicMaterial;
    rm.opacity += (rTarget - rm.opacity) * (animate ? k(dt, 6) : 1);
    tmp.position.copy(cur[0].p).add(new Vector3(0, cur[0].s.y + 0.04, 0));
    ring.position.copy(tmp.position);
    if (Math.abs(rTarget - rm.opacity) > 0.01) moving = true;

    if (sparkT >= 0) {
      sparkT += dt;
      for (let i = 0; i < SP; i++) {
        spVel[i * 3 + 1] -= 6 * dt;
        spPos[i * 3] += spVel[i * 3] * dt;
        spPos[i * 3 + 1] += spVel[i * 3 + 1] * dt;
        spPos[i * 3 + 2] += spVel[i * 3 + 2] * dt;
      }
      spGeo.attributes.position.needsUpdate = true;
      (sparks.material as PointsMaterial).opacity = Math.max(0, 1 - sparkT / 0.9);
      if (sparkT > 0.9) sparkT = -1;
      moving = true;
    }
    if (step === 'build' && since > 1.15 && since - dt <= 1.15 && animate) strike();

    ax += (tx * 0.12 - ax) * k(dt, 4);
    if (Math.abs(tx * 0.12 - ax) > 1e-4) moving = true;
    world.rotation.y = ax;
    renderer.render(scene, camera);
    dirty = false;
    if (visible && !document.hidden && (moving || dirty || animate)) raf = requestAnimationFrame(frame);
  };
  const run = () => {
    if (!raf && visible && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };

  root.addEventListener('forge:step', (e) => {
    step = (e as CustomEvent<Step>).detail;
    since = 0;
    run();
  });
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    run();
  });
  io.observe(host);
  document.addEventListener('visibilitychange', run);
  resize();
  run();
  requestAnimationFrame(() => root.classList.add('has-scene'));

  addEventListener(
    'pagehide',
    () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      host.parentElement?.removeEventListener('pointermove', onMove);
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose();
        (m.material as { dispose?: () => void } | undefined)?.dispose?.();
      });
      renderer.dispose();
    },
    { once: true },
  );
}
