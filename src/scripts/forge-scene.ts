// The hero scene: PyxForge's mark (the anvil, the piece on it and the spark) extruded from the
// same outline the app draws, lit like metal, with schematic edges and sparks thrown off the
// piece. It loads only on capable screens without reduced motion (see site.ts), renders only
// while visible, and leaves the static SVG mark in place if anything fails.
import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  EdgesGeometry,
  ExtrudeGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  Scene,
  Shape,
  Vector2,
  WebGLRenderer,
} from 'three';

const S = 1 / 56; // SVG units to scene units
const C = new Vector2(128, 140); // the mark's centre, in SVG units
const p = (x: number, y: number) => new Vector2((x - C.x) * S, -(y - C.y) * S);

function anvilShape() {
  const s = new Shape();
  const m = (x: number, y: number) => s.moveTo(p(x, y).x, p(x, y).y);
  const l = (x: number, y: number) => s.lineTo(p(x, y).x, p(x, y).y);
  const c = (x1: number, y1: number, x2: number, y2: number, x: number, y: number) => {
    const a = p(x1, y1), b = p(x2, y2), e = p(x, y);
    s.bezierCurveTo(a.x, a.y, b.x, b.y, e.x, e.y);
  };
  m(40, 118); l(98, 104); l(216, 104); l(216, 132); l(178, 132);
  c(164, 132, 154, 142, 154, 156); l(154, 166); l(188, 180); l(188, 204);
  l(68, 204); l(68, 180); l(102, 166); l(102, 156);
  c(102, 144, 94, 136, 82, 134); c(66, 131, 52, 126, 40, 118);
  return s;
}

function diamond(cx: number, cy: number, r: number) {
  const s = new Shape();
  const a = p(cx, cy - r), b = p(cx + r, cy), c = p(cx, cy + r), d = p(cx - r, cy);
  s.moveTo(a.x, a.y); s.lineTo(b.x, b.y); s.lineTo(c.x, c.y); s.lineTo(d.x, d.y); s.closePath();
  return s;
}

const css = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

export function mount(stage: HTMLElement) {
  const canvas = document.createElement('canvas');
  canvas.className = 'forge-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch {
    return; // no WebGL: the SVG stays
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  stage.appendChild(canvas);

  const chalk = new Color(css('--chalk', '#ece9e2'));
  const crimson = new Color(css('--crimson', '#d2475a'));
  const amber = new Color(css('--amber', '#d9a05b'));

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0.1, 8.6);

  const forge = new Group();
  scene.add(forge);

  // The anvil: few curve segments, flat shading, so it reads as a cut, faceted object.
  const anvilGeo = new ExtrudeGeometry(anvilShape(), { depth: 1.15, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 1, curveSegments: 5 });
  anvilGeo.center();
  const anvil = new Mesh(anvilGeo, new MeshStandardMaterial({ color: new Color('#8a7d6e'), metalness: 0.55, roughness: 0.38, flatShading: true }));
  const edges = new LineSegments(new EdgesGeometry(anvilGeo, 18), new LineBasicMaterial({ color: chalk, transparent: true, opacity: 0.32 }));
  anvil.add(edges);
  anvil.position.y = -0.55;
  forge.add(anvil);

  // The piece being worked: hot, so it carries its own light.
  const pieceGeo = new ExtrudeGeometry(diamond(134, 66, 26), { depth: 0.34, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 1 });
  pieceGeo.center();
  const piece = new Mesh(pieceGeo, new MeshStandardMaterial({ color: crimson, emissive: crimson, emissiveIntensity: 0.45, metalness: 0.3, roughness: 0.35, flatShading: true }));
  piece.add(new LineSegments(new EdgesGeometry(pieceGeo), new LineBasicMaterial({ color: new Color('#ffd9de'), transparent: true, opacity: 0.35 })));
  const pieceHome = p(134, 66);
  piece.position.set(pieceHome.x, pieceHome.y + 0.15, 0.1);
  forge.add(piece);

  const sparkGeo = new ExtrudeGeometry(diamond(186, 56, 10), { depth: 0.12, bevelEnabled: false });
  sparkGeo.center();
  const spark = new Mesh(sparkGeo, new MeshStandardMaterial({ color: amber, emissive: amber, emissiveIntensity: 0.9 }));
  const sparkHome = p(186, 56);
  spark.position.set(sparkHome.x, sparkHome.y + 0.2, 0.3);
  forge.add(spark);

  // Sparks: a fixed pool of points, thrown up from the piece and pulled down by gravity.
  const N = 140;
  const pos = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N);
  const sparkPts = new BufferGeometry();
  sparkPts.setAttribute('position', new BufferAttribute(pos, 3));
  const sparks = new Points(sparkPts, new PointsMaterial({ color: amber, size: 0.045, transparent: true, opacity: 0.9, depthWrite: false }));
  forge.add(sparks);
  const respawn = (i: number) => {
    pos[i * 3] = piece.position.x + (Math.random() - 0.5) * 0.3;
    pos[i * 3 + 1] = piece.position.y + (Math.random() - 0.5) * 0.2;
    pos[i * 3 + 2] = piece.position.z + (Math.random() - 0.5) * 0.3;
    const a = Math.random() * Math.PI * 2;
    const v = 0.6 + Math.random() * 1.6;
    vel[i * 3] = Math.cos(a) * v * 0.7;
    vel[i * 3 + 1] = 1.2 + Math.random() * 1.8;
    vel[i * 3 + 2] = Math.sin(a) * v * 0.5;
    life[i] = 0.6 + Math.random() * 1.2;
  };
  for (let i = 0; i < N; i++) {
    respawn(i);
    life[i] = Math.random() * 1.6; // start staggered
  }

  scene.add(new AmbientLight(0xffffff, 0.55));
  const key = new DirectionalLight(new Color('#ffe2c4'), 2.2);
  key.position.set(3, 4, 5);
  scene.add(key);
  const rim = new DirectionalLight(new Color('#8fb7c9'), 1.1);
  rim.position.set(-5, 2, -4);
  scene.add(rim);
  const glow = new PointLight(crimson, 6, 6, 1.6);
  glow.position.set(pieceHome.x, pieceHome.y + 0.2, 1.2);
  scene.add(glow);

  // Pointer parallax, eased.
  let tx = 0, ty = 0, rx = 0, ry = 0;
  const onMove = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - 0.5) * 0.5;
    ty = ((e.clientY - r.top) / r.height - 0.5) * 0.3;
  };
  window.addEventListener('pointermove', onMove, { passive: true });

  const resize = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  resize();

  let visible = true, raf = 0, last = performance.now(), t = 0;
  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    rx += (ty - rx) * 0.04;
    ry += (tx - ry) * 0.04;
    forge.rotation.y = -0.55 + Math.sin(t * 0.25) * 0.35 + ry;
    forge.rotation.x = 0.12 + rx;
    piece.position.y = pieceHome.y + 0.15 + Math.sin(t * 1.4) * 0.06;
    piece.rotation.y = t * 0.6;
    spark.rotation.z = t * 1.2;
    spark.material.emissiveIntensity = 0.6 + Math.abs(Math.sin(t * 3)) * 0.6;
    glow.intensity = 5 + Math.sin(t * 5.3) * 0.8 + Math.sin(t * 2.1) * 0.6;
    for (let i = 0; i < N; i++) {
      life[i] -= dt;
      if (life[i] <= 0) respawn(i);
      vel[i * 3 + 1] -= 4.2 * dt;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
    }
    sparkPts.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const run = () => {
    if (!raf && visible && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    run();
  });
  io.observe(stage);
  document.addEventListener('visibilitychange', run);
  run();
  requestAnimationFrame(() => stage.classList.add('has-scene'));

  addEventListener(
    'pagehide',
    () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose();
        const mat = m.material as { dispose?: () => void } | undefined;
        mat?.dispose?.();
      });
      renderer.dispose();
    },
    { once: true },
  );
}
