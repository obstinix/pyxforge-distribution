// The forge scene. The example boot sector's 512 bytes as 64 instanced blocks (8 bytes each,
// height from their byte sum) worked on PyxForge's anvil, extruded from the mark's own outline.
// Four states follow the plate's steps:
//   edit   blocks laid out like lines of source, unbuilt (translucent)
//   build  they fly onto the anvil in byte order, hot, and cool into an ingot
//   boot   the ingot at rest; the signature block (55 AA) lit amber
//   debug  rows lifted apart; block 0 (0x7C00, FA: cli) marked as the breakpoint
// Orthographic, so it reads as a technical drawing. Renders only while visible; one draw call
// for the blocks; disposes everything when the page goes.
//
// Every part answers input: drag (or arrow keys) turns the view all the way round and over the
// top, the wheel (once the visitor is exploring, or with Ctrl), pinch and +/- zoom, hovering a
// block names its 8 bytes, clicking pins it (in debug, it moves the breakpoint there), and
// clicking the anvil strikes it. Scrolling past the plate turns it a little until the visitor
// takes the camera.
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
  Raycaster,
  RingGeometry,
  Vector2,
  MeshBasicMaterial,
  Scene,
  Shape,
  Vector3,
  WebGLRenderer,
  DoubleSide,
} from 'three';
import { BLOCK_LIST, hex } from '../lib/bootbin';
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
  // With a scene to drive, the stage becomes a focusable 3D view (the byte map needs none of this).
  host.removeAttribute('aria-hidden');
  host.tabIndex = 0;
  host.setAttribute('role', 'application');
  host.setAttribute('aria-roledescription', '3D view');
  host.setAttribute('aria-label', host.dataset.label ?? '3D view');
  host.setAttribute('aria-describedby', 'forge-readout');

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
  // The camera orbits a fixed point. Home is a near-isometric view: 45 degrees around, about
  // 30 degrees down. Elevation stops just short of the poles so "up" never flips.
  const TARGET = new Vector3(0, -0.55, 0);
  const HOME = { az: Math.PI / 4, el: Math.atan2(0.82, Math.SQRT2), zoom: 1 };
  const EL_MAX = 1.5;
  const view = { ...HOME };
  const goal = { ...HOME };
  const placeCamera = () => {
    const r = 10;
    camera.position.set(TARGET.x + r * Math.cos(view.el) * Math.sin(view.az), TARGET.y + r * Math.sin(view.el), TARGET.z + r * Math.cos(view.el) * Math.cos(view.az));
    camera.lookAt(TARGET);
    if (camera.zoom !== view.zoom) {
      camera.zoom = view.zoom;
      camera.updateProjectionMatrix();
    }
  };
  placeCamera();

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
    if (step === 'debug' && i === bp) return C.crimson;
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

  // The pinned block's outline: a hairline box drawn around it.
  const selBox = new LineSegments(new EdgesGeometry(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0)), new LineBasicMaterial({ color: C.amber, transparent: true, opacity: 0 }));
  world.add(selBox);

  // Sparks: one short burst when the ingot is struck at the end of the build, nothing else.
  const SP = 48;
  const spPos = new Float32Array(SP * 3);
  const spVel = new Float32Array(SP * 3);
  const spGeo = new BufferGeometry();
  spGeo.setAttribute('position', new BufferAttribute(spPos, 3));
  const sparks = new Points(spGeo, new PointsMaterial({ color: C.amber, size: 0.05, transparent: true, opacity: 0, depthWrite: false }));
  world.add(sparks);
  let sparkT = -1;
  let shake = 0;
  const strike = (at?: Vector3) => {
    for (let i = 0; i < SP; i++) {
      const o = at ?? new Vector3(0, 0, 0);
      const spread = at ? 0.4 : 2.4;
      spPos.set([o.x + (rand(i, 3) - 0.5) * spread, o.y + 0.35, o.z + (rand(i, 4) - 0.5) * spread], i * 3);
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

  // ---- interaction ---------------------------------------------------------------------------
  const tip = root.querySelector<HTMLElement>('[data-tip]');
  const readout = root.querySelector<HTMLElement>('[data-readout]');
  const exploreBtn = root.querySelector<HTMLButtonElement>('[data-explore]');
  const ray = new Raycaster();
  const ndc = new Vector2();
  let hovered = -1; // block under the pointer
  let pinned = -1; // block the visitor chose
  let bp = 0; // the breakpoint's block in debug
  let taken = false; // the visitor has moved the camera: scroll and parallax stop steering it
  let exploring = false;
  let tx = 0; // pointer parallax before the camera is taken
  let scrollTurn = 0;

  const engage = () => {
    if (!taken) {
      taken = true;
      root.dispatchEvent(new CustomEvent('forge:engage'));
    }
  };
  // boot.asm: instructions up to 0x31, then the message (mov si, 0x7C31), then padding.
  const MSG = 0x31;
  const kindOf = (i: number) => {
    const b = BLOCK_LIST[i];
    if (b.kind !== 'code') return b.kind === 'pad' ? 'zero padding up to byte 510' : 'the boot signature the BIOS checks';
    if (b.offset + 8 <= MSG) return 'instructions';
    return b.offset < MSG ? 'instructions, then the message' : 'the message it prints';
  };
  const hasCode = (i: number) => BLOCK_LIST[i].kind === 'code' && BLOCK_LIST[i].offset < MSG;
  const ascii = (bs: number[]) => bs.map((x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : '.')).join('');
  const describe = (i: number) => {
    const b = BLOCK_LIST[i];
    return { head: `0x${hex(0x7c00 + b.offset, 4)} · ${kindOf(i)}`, bytes: b.bytes.map((x) => hex(x)).join(' '), text: ascii(b.bytes) };
  };
  const say = (text: string) => {
    if (readout) readout.textContent = text;
  };
  const blockTop = (i: number) => new Vector3().copy(cur[i].p).add(new Vector3(0, cur[i].s.y, 0));
  const placeTip = () => {
    if (!tip) return;
    const i = hovered >= 0 ? hovered : -1;
    if (i < 0) {
      tip.hidden = true;
      return;
    }
    const d = describe(i);
    tip.hidden = false;
    tip.querySelector('[data-tip-h]')!.textContent = d.head;
    tip.querySelector('[data-tip-b]')!.textContent = d.bytes;
    tip.querySelector('[data-tip-t]')!.textContent = d.text;
    const v = blockTop(i).applyMatrix4(world.matrixWorld).project(camera);
    const w = host.clientWidth, h = host.clientHeight;
    const x = Math.max(8, Math.min(w - tip.offsetWidth - 8, ((v.x + 1) / 2) * w - tip.offsetWidth / 2));
    const y = Math.max(8, ((1 - v.y) / 2) * h - tip.offsetHeight - 14);
    tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  };
  const pick = (cx: number, cy: number): { block: number; anvil: boolean } => {
    const r = host.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hb = ray.intersectObject(blocks, false)[0];
    const ha = ray.intersectObject(anvil, false)[0];
    if (hb && hb.instanceId !== undefined && (!ha || hb.distance <= ha.distance)) return { block: hb.instanceId, anvil: false };
    return { block: -1, anvil: !!ha };
  };
  const choose = (i: number) => {
    pinned = i;
    if (i < 0) {
      say('');
      dirty = true;
      return run();
    }
    const d = describe(i);
    const b = BLOCK_LIST[i];
    if (step === 'debug' && hasCode(i)) {
      bp = i;
      say(`Breakpoint moved to 0x${hex(0x7c00 + b.offset, 4)}: ${d.bytes}`);
    } else if (step === 'debug') say(`${d.head}: no instructions here, so no breakpoint. ${d.bytes}`);
    else say(`${d.head}: ${d.bytes}  “${d.text}”`);
    dirty = true;
    run();
  };
  const hitAnvil = (at?: Vector3) => {
    shake = 1;
    strike(at);
    say('The anvil, extruded from PyxForge’s mark. Struck.');
    run();
  };

  // Pointers: one drags the camera (a short press without moving is a click), two pinch-zoom.
  const pts = new Map<number, { x: number; y: number }>();
  let moved = 0, vel = { az: 0, el: 0 }, lastMove = 0, pinch = 0; // vel: radians per second
  const canvas = renderer.domElement;
  const setTouchMode = () => (canvas.style.touchAction = exploring ? 'none' : 'pan-y');
  setTouchMode();
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* a pointer the browser no longer tracks: dragging still works inside the canvas */
    }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = 0;
    vel = { az: 0, el: 0 };
    lastMove = performance.now();
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) {
      // Hover only.
      const r = host.getBoundingClientRect();
      tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
      const h = pick(e.clientX, e.clientY);
      canvas.style.cursor = h.block >= 0 || h.anvil ? 'pointer' : 'grab';
      if (h.block !== hovered) {
        hovered = h.block;
        dirty = true;
      }
      return run();
    }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0) zoomBy(d / pinch);
      pinch = d;
      return;
    }
    if (moved < 4) return;
    engage();
    hovered = -1;
    canvas.style.cursor = 'grabbing';
    // Touch outside explore mode turns around the vertical axis only; the page keeps its scroll.
    const dEl = e.pointerType === 'touch' && !exploring ? 0 : dy * 0.008;
    const t = performance.now();
    const dts = Math.max(0.008, (t - lastMove) / 1000);
    lastMove = t;
    // Smoothed angular speed, for the flick on release.
    vel = { az: vel.az * 0.6 + ((-dx * 0.008) / dts) * 0.4, el: vel.el * 0.6 + (dEl / dts) * 0.4 };
    goal.az += -dx * 0.008;
    goal.el = Math.max(-EL_MAX, Math.min(EL_MAX, goal.el + dEl));
    if (!animate) Object.assign(view, { az: goal.az, el: goal.el });
    run();
  });
  const up = (e: PointerEvent) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    pinch = 0;
    canvas.style.cursor = 'grab';
    if (moved < 4 && pts.size === 0) {
      const h = pick(e.clientX, e.clientY);
      if (h.block >= 0) choose(h.block === pinned ? -1 : h.block);
      else if (h.anvil) hitAnvil();
      else choose(-1);
    } else if (animate && pts.size === 0 && performance.now() - lastMove < 60) {
      // A flick carries on a little: a tenth of a second of its speed, never more than ~35°.
      const cap = (v: number) => Math.max(-0.6, Math.min(0.6, v * 0.1));
      goal.az += cap(vel.az);
      goal.el = Math.max(-EL_MAX, Math.min(EL_MAX, goal.el + cap(vel.el)));
      run();
    }
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => {
    if (!pts.size && hovered >= 0) {
      hovered = -1;
      dirty = true;
      run();
    }
    tx = 0;
  });

  const zoomBy = (f: number) => {
    engage();
    goal.zoom = Math.max(0.6, Math.min(3.2, goal.zoom * f));
    if (!animate) view.zoom = goal.zoom;
    run();
  };
  // The wheel zooms only when the visitor is exploring or holds Ctrl: otherwise it scrolls the page.
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!exploring && !e.ctrlKey) return;
      e.preventDefault();
      zoomBy(Math.exp(-e.deltaY * 0.0015));
    },
    { passive: false },
  );

  const reset = () => {
    Object.assign(goal, HOME);
    if (!animate) Object.assign(view, HOME);
    taken = false;
    run();
  };
  const setExplore = (on: boolean) => {
    exploring = on;
    root.classList.toggle('exploring', on);
    exploreBtn?.setAttribute('aria-pressed', String(on));
    setTouchMode();
    if (on) {
      engage();
      host.focus({ preventScroll: true });
      say('Exploring: drag to turn, scroll or pinch to zoom, click a block or the anvil. Esc to stop.');
    } else say('');
  };
  exploreBtn?.addEventListener('click', () => setExplore(!exploring));
  root.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach((b) => b.addEventListener('click', () => zoomBy(b.dataset.zoom === 'in' ? 1.25 : 0.8)));
  root.querySelector<HTMLButtonElement>('[data-reset]')?.addEventListener('click', reset);

  // Keyboard on the focused stage: arrows turn, +/- zoom, [ ] step through the blocks, Enter
  // strikes the anvil, 0 resets, Esc leaves explore mode.
  host.addEventListener('keydown', (e) => {
    const t = 0.18;
    let used = true;
    if (e.key === 'ArrowLeft') goal.az -= t;
    else if (e.key === 'ArrowRight') goal.az += t;
    else if (e.key === 'ArrowUp') goal.el = Math.min(EL_MAX, goal.el + t);
    else if (e.key === 'ArrowDown') goal.el = Math.max(-EL_MAX, goal.el - t);
    else if (e.key === '+' || e.key === '=') zoomBy(1.25);
    else if (e.key === '-' || e.key === '_') zoomBy(0.8);
    else if (e.key === ']' || e.key === '[') {
      const n = pinned < 0 ? (e.key === ']' ? 0 : N - 1) : (pinned + (e.key === ']' ? 1 : N - 1)) % N;
      choose(n);
    } else if (e.key === 'Enter' || e.key === ' ') hitAnvil();
    else if (e.key === '0') reset();
    else if (e.key === 'Escape' && exploring) setExplore(false);
    else used = false;
    if (!used) return;
    e.preventDefault();
    if (e.key.startsWith('Arrow')) {
      engage();
      if (!animate) Object.assign(view, { az: goal.az, el: goal.el });
    }
    run();
  });

  // Scrolling past the plate turns it a quarter of the way round, until the camera is taken.
  const onScroll = () => {
    if (!animate || taken) return;
    const r = root.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height)));
    scrollTurn = p * 0.9;
    run();
  };
  addEventListener('scroll', onScroll, { passive: true });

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
  const tmpP = new Vector3();
  const tmpC = new Color();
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
      const lit = i === hovered || i === pinned;
      if (lit) {
        tmpP.copy(c.p).y += 0.12;
        m4.compose(tmpP, c.q, c.s);
        tmpC.copy(col[i]).lerp(i === pinned ? C.amber : C.chalk, 0.55);
        blocks.setColorAt(i, tmpC);
      } else {
        m4.compose(c.p, c.q, c.s);
        blocks.setColorAt(i, col[i]);
      }
      blocks.setMatrixAt(i, m4);
    }
    blocks.instanceMatrix.needsUpdate = true;
    blocks.computeBoundingSphere(); // keeps picking and culling true to where the blocks are
    if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;
    const editness = step === 'edit' ? 1 : 0;
    mat.opacity += (1 - editness * 0.45 - mat.opacity) * (animate ? k(dt, 6) : 1);
    if (heat > 0) moving = true;

    // The ring rides above block 0 in debug.
    const rTarget = step === 'debug' ? 1 : 0;
    const rm = ring.material as MeshBasicMaterial;
    rm.opacity += (rTarget - rm.opacity) * (animate ? k(dt, 6) : 1);
    tmp.position.copy(cur[bp].p).add(new Vector3(0, cur[bp].s.y + 0.04, 0));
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

    // The pinned block's outline.
    const sm = selBox.material as LineBasicMaterial;
    if (pinned >= 0) {
      const c = cur[pinned];
      selBox.position.set(c.p.x, c.p.y + 0.12, c.p.z);
      selBox.scale.set(c.s.x + 0.05, c.s.y + 0.03, c.s.z + 0.05);
    }
    sm.opacity = pinned >= 0 ? 1 : 0;

    // The anvil rings when struck.
    if (shake > 0) {
      shake = Math.max(0, shake - dt * 3);
      anvil.position.x = Math.sin(now / 18) * 0.03 * shake;
      moving = true;
    }

    // Camera: eased towards its goal (pointer parallax and scroll steer it until it is taken).
    const azGoal = goal.az + (taken ? 0 : tx * 0.12 + scrollTurn);
    const e = animate ? k(dt, 9) : 1;
    view.az += (azGoal - view.az) * e;
    view.el += (goal.el - view.el) * e;
    view.zoom += (goal.zoom - view.zoom) * e;
    if (Math.abs(azGoal - view.az) + Math.abs(goal.el - view.el) + Math.abs(goal.zoom - view.zoom) > 1e-4) moving = true;
    placeCamera();
    renderer.render(scene, camera);
    placeTip();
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
      removeEventListener('scroll', onScroll);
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
