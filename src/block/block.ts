// The block on the home page: the logo as a real solid, made of thirty bricks that are printed with
// PyxForge's own source. It can be turned, taken apart brick by brick, dropped, thrown and rebuilt.
import { BackSide, Color, DirectionalLight, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, ShadowMaterial, SphereGeometry, Vector3, WebGLRenderer } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import data from '../data/block.json';
import { $, base, breath, calm, say } from '../ui/env';
import { axes, Fall, loosen, type Q, type V3 } from './fall';
import { material } from './material';
import { BRICK, CELLS, place, TILT } from './shape';

/** The logo's angle: halfway between the P and the F. */
const REST = -Math.PI / 4;
const SWAY = 0.17;
/** How wide the resting solid is, in heights of a brick, and how far away the eye is. */
const SPAN = 7.95;
const FAR = 44;
const HALF = BRICK.map((v) => v / 2) as V3;
const HOME = CELLS.map(place);

type State = 'whole' | 'fallen' | 'building';
interface Hit {
  i: number;
  /** Where the ray meets it, and which way that side looks. */
  p: V3;
  n: V3;
  far: number;
}

/** What the block stands in, for the soft light and for what shines on its edges: a dark room, a pale
    ceiling, and one long lamp on each side. */
function studio(): Scene {
  const s = new Scene();
  const put = (geometry: SphereGeometry | PlaneGeometry, light: number, at?: V3) => {
    const m = new Mesh(geometry, new MeshBasicMaterial({ color: new Color(light, light * 0.97, light * 0.92), side: BackSide }));
    if (at) {
      m.position.set(...at);
      m.lookAt(0, 0, 0);
      m.rotateY(Math.PI);
    }
    s.add(m);
  };
  put(new SphereGeometry(40, 16, 12), 0.13);
  put(new PlaneGeometry(26, 26), 1.25, [0, 18, 2]);
  put(new PlaneGeometry(5, 20), 3.2, [-17, 5, 8]);
  put(new PlaneGeometry(7, 18), 3.0, [16, 4, 10]);
  return s;
}

export class Block {
  state: State = 'whole';
  private scene = new Scene();
  private camera = new PerspectiveCamera();
  private mesh!: InstancedMesh;
  private free!: InstancedBufferAttribute;
  private sun = new DirectionalLight('#fff5ea', 3.15);
  private ground: Mesh;
  /** Heights of a brick in a CSS pixel, and the middle of the solid on the canvas. */
  private unit = 1;
  private at: [number, number] = [0, 0];
  private size: [number, number] = [0, 0];

  private yaw = REST;
  private pitch = 0;
  private spin: [number, number] = [0, 0];
  private goal = REST;
  private idle = 0;
  private phase = 0;
  private hover = -1;
  private side: V3 = [0, 0, 1];
  private out = CELLS.map(() => 0);
  private outSide: V3[] = CELLS.map(() => [0, 0, 1]);

  private pose: { p: V3; q: Q }[] = CELLS.map((_, i) => ({ p: [...HOME[i]], q: [0, 0, 0, 1] }));
  private fall: Fall | null = null;
  private from: { p: V3; q: Q }[] = [];
  private built = 0;

  private ready = false;
  private raf = 0;
  private last = 0;
  private seen = true;
  private slow = 0;
  private limit = 2;

  static async make(hero: HTMLElement, canvas: HTMLCanvasElement): Promise<Block | null> {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    if (!gl) return null;
    await breath();
    const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
    const b = new Block(hero, canvas, renderer);
    await breath();
    await b.build();
    return b;
  }

  private constructor(private hero: HTMLElement, private canvas: HTMLCanvasElement, private renderer: WebGLRenderer) {
    renderer.toneMapping = NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 5;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.025;
    // Its shadow, on a floor that is not to be seen.
    this.ground = new Mesh(new PlaneGeometry(80, 24), new ShadowMaterial({ opacity: 0.8 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(sun, sun.target, this.ground);
  }

  /** Made in short steps with a breath between them, so that the page never waits for it. */
  private async build(): Promise<void> {
    const env = new PMREMGenerator(this.renderer);
    this.scene.environment = env.fromScene(studio(), 0.03, 1, 60).texture;
    env.dispose();
    await breath();
    const geometry = new RoundedBoxGeometry(BRICK[0], BRICK[1], BRICK[2], 3, 0.055);
    const cells = new Float32Array(CELLS.flat());
    geometry.setAttribute('aCell', new InstancedBufferAttribute(cells, 3));
    this.free = new InstancedBufferAttribute(new Float32Array(CELLS.length), 1);
    geometry.setAttribute('aFree', this.free);
    this.mesh = new InstancedMesh(geometry, await material(data.bricks, Math.min(16, this.renderer.capabilities.getMaxAnisotropy())), CELLS.length);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    await breath();
    this.measure();
    this.settle();
    // The driver compiles beside the page, not in its way.
    await this.renderer.compileAsync(this.scene, this.camera);
    await breath();
    new ResizeObserver(() => this.measure()).observe(this.hero);
    // Several changes may come at once: the last one is how it is now.
    new IntersectionObserver((all) => {
      this.seen = all.at(-1)!.isIntersecting;
      this.wake();
    }).observe(this.hero);
    document.addEventListener('visibilitychange', () => this.wake());
    this.hands();
    this.tell();
    this.draw();
    this.ready = true;
    this.wake();
  }

  // ---- where it is on the page -----------------------------------------------------------------

  private get box(): HTMLElement {
    return $('[data-block]', this.hero)!;
  }

  private measure(): void {
    const [h, b] = [this.hero.getBoundingClientRect(), this.box.getBoundingClientRect()];
    const [w, hi] = [this.hero.clientWidth, this.hero.clientHeight];
    if (!w || !b.width) return;
    this.size = [w, hi];
    this.at = [b.left - h.left + b.width / 2, b.top - h.top + b.height / 2];
    this.unit = SPAN / b.width;
    this.renderer.setPixelRatio(Math.min(this.limit, devicePixelRatio || 1));
    this.renderer.setSize(w, hi, false);
    // The eye looks at the solid from a little above, and the middle of the picture is where the solid is:
    // so it looks the same wherever it stands on the page.
    const f = FAR / this.unit;
    const near = 20;
    const [cx, cy] = this.at;
    this.camera.near = near;
    this.camera.far = 90;
    this.camera.projectionMatrix.makePerspective((-cx * near) / f, ((w - cx) * near) / f, (cy * near) / f, (-(hi - cy) * near) / f, near, 90);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    this.camera.position.set(0, Math.sin(TILT) * FAR, Math.cos(TILT) * FAR);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
    const { x, z, floor } = this.room();
    this.ground.position.y = floor;
    this.sun.position.set(-1.9, 9.2, 12.8);
    const s = this.sun.shadow.camera;
    const reach = Math.max(9, Math.hypot(x[1] - x[0], z[1] - z[0]) / 2 + 1.5);
    [s.left, s.right, s.top, s.bottom, s.near, s.far] = [-reach, reach, reach * 0.9, -reach * 0.9, 1, 40];
    s.updateProjectionMatrix();
    if (this.fall) {
      Object.assign(this.fall.room, this.room());
      this.fall.wake();
    }
    this.wake();
  }

  /** The point of the world that is seen at a place of the hero, on the upright plane through a point. */
  private point(x: number, y: number, z = 0): V3 {
    const { from, way } = this.ray(x, y);
    const t = (z - from[2]) / way[2];
    return [0, 1, 2].map((k) => from[k] + way[k] * t) as V3;
  }

  private ray(x: number, y: number): { from: V3; way: V3 } {
    const v = new Vector3(((x - this.at[0]) * this.unit) / FAR, (-(y - this.at[1]) * this.unit) / FAR, -1).normalize().applyQuaternion(this.camera.quaternion);
    return { from: this.camera.position.toArray(), way: v.toArray() as V3 };
  }

  /** Where the bricks can lie: on the lower edge of the screen, and never on the words. */
  private room(): { floor: number; x: [number, number]; z: [number, number] } {
    const [w, h] = this.size;
    const words = $('.hero-text', this.hero)!.getBoundingClientRect();
    const top = this.hero.getBoundingClientRect();
    const beside = words.right - top.left < this.at[0];
    const z: [number, number] = beside ? [-3.4, 2.3] : [-4.2, 1.5];
    // On a small screen the words are under the block: there the heap lies on the headline.
    const edge = beside ? h - 20 : words.top - top.top - 4;
    const floor = this.point(this.at[0], edge, z[1])[1];
    const left = beside ? words.right - top.left + 14 : 6;
    return { floor, x: [this.point(left, this.at[1], 0)[0], this.point(w - 6, this.at[1], 0)[0]], z };
  }

  // ---- hands -----------------------------------------------------------------------------------

  /** The brick under a point of the hero. */
  private pick(x: number, y: number): Hit | null {
    const { from, way } = this.ray(x, y);
    let best: Hit | null = null;
    this.pose.forEach(({ p, q }, i) => {
      const X = axes(q);
      let [near, far, side, sign] = [-Infinity, Infinity, 0, 1];
      for (let k = 0; k < 3; k++) {
        const o = (p[0] - from[0]) * X[k][0] + (p[1] - from[1]) * X[k][1] + (p[2] - from[2]) * X[k][2];
        const d = way[0] * X[k][0] + way[1] * X[k][1] + way[2] * X[k][2];
        if (Math.abs(d) < 1e-6) {
          if (Math.abs(o) > HALF[k]) return;
          continue;
        }
        const [a, b] = [(o - HALF[k]) / d, (o + HALF[k]) / d].sort((s, t) => s - t);
        if (a > near) [near, side, sign] = [a, k, d > 0 ? -1 : 1];
        far = Math.min(far, b);
      }
      if (near > far || near < 0 || (best && best.far <= near)) return;
      best = { i, far: near, p: [0, 1, 2].map((k) => from[k] + way[k] * near) as V3, n: X[side].map((v) => v * sign) as V3 };
    });
    return best;
  }

  private hands(): void {
    const { hero } = this;
    let drag: { id: number; x: number; y: number; t: number; far: number; hit: Hit; began: number; from: [number, number]; sure: boolean } | null = null;
    let wait = 0;
    let beside = { x: 0, y: 0, t: 0 };
    const at = (e: { clientX: number; clientY: number }): [number, number] => {
      const r = hero.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const words = (e: Event) => !!(e.target as HTMLElement).closest?.('a, button, p, h1, li');
    /** The place where the solid stands, and the line that says what a double click does: there it needs no brick. */
    const near = (x: number, y: number) =>
      [this.box, $('[data-block-hint]', hero)!].some((el) => {
        const r = el.getBoundingClientRect();
        const [a, b] = at({ clientX: r.left, clientY: r.top });
        return x > a - 12 && x < a + r.width + 12 && y > b - 12 && y < b + r.height + 12;
      });
    hero.addEventListener('pointerdown', (e) => {
      if (e.button || words(e) || this.state === 'building') return;
      const [x, y] = at(e);
      const hit = this.pick(x, y);
      const t = performance.now();
      if (!hit) {
        // The second half of a double click may miss the brick that the first half met.
        const twice = wait > 0 || (near(x, y) && t - beside.t < 400 && Math.hypot(x - beside.x, y - beside.y) < 30);
        clearTimeout(wait);
        wait = 0;
        beside = { x, y, t: twice ? 0 : t };
        if (twice) this.toggle();
        return;
      }
      drag = { id: e.pointerId, x, y, t, far: 0, hit, began: t, from: [x, y], sure: false };
      this.spin = [0, 0];
      this.idle = 0;
      if (this.fall) this.fall.bodies[hit.i].hand = [...this.fall.bodies[hit.i].p];
      try {
        hero.setPointerCapture(e.pointerId);
      } catch {
        // The pointer may already be gone.
      }
      hero.style.cursor = 'grabbing';
      this.wake();
    });
    // A double click would select the words beside the block, and the next pull would drag those instead of a brick.
    for (const kind of ['mousedown', 'dragstart']) hero.addEventListener(kind, (e) => (drag || (e as MouseEvent).detail > 1 && !words(e) && near(...at(e as MouseEvent))) && e.preventDefault());
    // A finger that swipes scrolls the page, over the bricks as well. One that rests on a brick for a moment, or
    // goes sideways, takes it.
    hero.addEventListener('touchmove', (e) => {
      if (!drag || !this.fall || e.touches.length > 1) return;
      const [x, y] = at(e.touches[0]);
      drag.sure ||= performance.now() - drag.began > 160 || Math.abs(x - drag.from[0]) > Math.abs(y - drag.from[1]);
      if (drag.sure && e.cancelable) e.preventDefault();
    }, { passive: false });
    hero.addEventListener('pointermove', (e) => {
      const [x, y] = at(e);
      if (!drag || drag.id !== e.pointerId) {
        if (e.pointerType === 'touch' || this.state === 'building') return;
        const hit = words(e) ? null : this.pick(x, y);
        this.point_(hit);
        hero.style.cursor = hit ? 'grab' : '';
        return;
      }
      const now = performance.now();
      const dt = Math.max(4, now - drag.t) / 1000;
      const [dx, dy] = [x - drag.x, y - drag.y];
      drag.far += Math.abs(dx) + Math.abs(dy);
      if (this.fall) {
        const b = this.fall.bodies[drag.hit.i];
        // It is lifted a little, so that it goes over the others.
        b.hand = this.point(x, y, Math.min(this.fall.room.z[1] - 0.8, Math.max(this.fall.room.z[0] + 0.8, b.p[2])));
        b.hand[1] = Math.max(b.hand[1], this.fall.room.floor + 0.75);
      } else if (drag.far > 5) {
        const k = calm() ? 0 : 0.35;
        this.yaw += dx * 0.0085;
        this.pitch = Math.max(-0.75, Math.min(0.75, this.pitch + dy * 0.006));
        this.spin = [this.spin[0] * (1 - k) + ((dx * 0.0085) / dt) * k, this.spin[1] * (1 - k) + ((dy * 0.006) / dt) * k];
        this.point_(null);
      }
      drag.x = x;
      drag.y = y;
      drag.t = now;
      this.wake();
    });
    const end = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      const { hit, far, t } = drag;
      drag = null;
      hero.style.cursor = '';
      if (this.fall) this.fall.bodies[hit.i].hand = null;
      // Held still before it is let go, it does not spin on.
      if (performance.now() - t > 90) this.spin = [0, 0];
      this.release();
      this.wake();
      if (e.type !== 'pointerup' || far > 5) return;
      // A click opens the package, unless it is the first half of a double click.
      if (wait) {
        clearTimeout(wait);
        wait = 0;
        return this.toggle();
      }
      wait = window.setTimeout(() => {
        wait = 0;
        location.href = `${base()}/explore#${data.bricks[hit.i].package}`;
      }, 280);
    };
    hero.addEventListener('pointerup', end);
    hero.addEventListener('pointercancel', end);
    hero.addEventListener('pointerleave', () => !drag && this.point_(null));
    this.box.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const turn = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (turn && this.state === 'whole') {
        e.preventDefault();
        this.idle = 0;
        this.yaw += turn[0] * (calm() ? 0.3 : 0);
        this.pitch = Math.max(-0.75, Math.min(0.75, this.pitch + turn[1] * (calm() ? 0.2 : 0)));
        this.spin = calm() ? [0, 0] : [this.spin[0] + turn[0] * 2.6, this.spin[1] + turn[1] * 1.8];
        this.release();
        this.wake();
      } else if (e.key === ' ') {
        e.preventDefault();
        this.toggle();
      }
    });
  }

  /** Lets it turn on, to the nearest place where it looks like the logo again. */
  private release(): void {
    const turn = Math.PI * 2;
    this.goal = REST + Math.round((this.yaw + this.spin[0] * 0.55 - REST) / turn) * turn;
  }

  /** A brick is pointed at: it comes out a little, and its file is named. */
  private point_(hit: Hit | null): void {
    const i = hit?.i ?? -1;
    if (hit) this.side = hit.n;
    if (i === this.hover) return;
    this.hover = i;
    const name = $('[data-block-name]', this.hero)!;
    name.hidden = i < 0;
    if (i >= 0) name.textContent = `${data.bricks[i].package.replace(/^internal\//, '')}/${data.bricks[i].file}`;
    this.wake();
  }

  toggle(): void {
    if (this.state === 'whole') this.drop();
    else if (this.state === 'fallen') this.rebuild();
  }

  drop(): void {
    if (this.state !== 'whole') return;
    this.point_(null);
    const room = this.room();
    this.fall = new Fall(loosen(this.pose, this.spin, room.floor), room, HALF);
    this.state = 'fallen';
    this.hero.classList.add('is-fallen');
    this.tell();
    if (calm()) for (let t = 0; t < 8 && this.fall.moving; t += 0.05) this.fall.step(0.05);
    say('The block fell apart.');
    this.wake();
  }

  rebuild(): void {
    if (this.state !== 'fallen') return;
    this.point_(null);
    this.from = this.pose.map(({ p, q }) => ({ p: [...p], q: [...q] }));
    this.fall = null;
    this.state = 'building';
    this.built = calm() ? 99 : 0;
    this.yaw = this.goal = REST;
    this.pitch = 0;
    this.spin = [0, 0];
    this.phase = this.idle = 0;
    say('The block is whole again.');
    this.wake();
  }

  private tell(): void {
    const line = $('[data-block-hint]', this.hero)!;
    const text = (this.state === 'whole' ? line.dataset.whole : line.dataset.fallen)!;
    line.textContent = matchMedia('(pointer: coarse)').matches ? text.replace('click', 'tap') : text;
  }

  // ---- time ------------------------------------------------------------------------------------

  wake(): void {
    if (this.raf || !this.ready || !this.seen || document.hidden) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    this.raf = 0;
    if (!this.seen || document.hidden) return;
    const ms = now - this.last;
    // Swaying by itself it needs fewer pictures than when it is taken in hand.
    if (ms < (this.quiet ? 28 : 7)) return void (this.raf = requestAnimationFrame(this.tick));
    this.last = now;
    if (!this.quiet) this.govern(ms);
    const more = this.update(Math.min(0.05, ms / 1000));
    this.draw();
    if (more) this.raf = requestAnimationFrame(this.tick);
  };
  private get quiet(): boolean {
    return this.state === 'whole' && this.idle > 2 && this.hover < 0;
  }

  private govern(ms: number): void {
    if (ms > 200) return;
    this.slow = Math.max(0, this.slow + (ms > 24 ? 1 : -0.5));
    if (this.slow < 30 || this.limit <= 1) return;
    this.slow = 0;
    this.limit = Math.max(1, Math.min(this.limit, devicePixelRatio || 1) - 0.5);
    this.measure();
  }

  private update(dt: number): boolean {
    if (this.state === 'fallen') {
      this.fall!.step(dt);
      this.fall!.bodies.forEach((b, i) => (this.pose[i] = { p: b.p, q: b.q }));
      let free = false;
      for (let i = 0; i < CELLS.length; i++) {
        const f = this.free.array[i];
        if (f < 1) (this.free.array[i] = Math.min(1, f + dt * 5)), (free = true);
      }
      this.free.needsUpdate = free;
      return this.fall!.moving || free;
    }
    if (this.state === 'building') return this.assemble(dt);

    this.idle += dt;
    if (calm()) this.spin = [0, 0];
    else {
      // It goes on turning, and a weak spring brings it to the logo's angle. Left alone, it sways.
      const swing = Math.min(1, Math.max(0, (this.idle - 1.2) / 3)) * SWAY;
      this.phase += dt * Math.min(1, this.idle / 3);
      const goal = this.goal + Math.sin(this.phase * 0.62) * swing;
      const held = this.hero.style.cursor === 'grabbing';
      if (!held) {
        this.spin[0] += ((goal - this.yaw) * 7.5 - this.spin[0] * 2.9) * dt;
        this.spin[1] += (-this.pitch * 11 - this.spin[1] * 4.2) * dt;
        this.yaw += this.spin[0] * dt;
        this.pitch += this.spin[1] * dt;
      }
    }
    this.settle(dt);
    return !calm() || this.out.some((o) => o > 0.002) || this.hover >= 0;
  }

  /** Puts every brick where it belongs in the solid, as that is turned now. */
  private settle(dt = 0): void {
    const turn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), this.pitch).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), this.yaw));
    const back = turn.clone().invert();
    if (this.hover >= 0) this.outSide[this.hover] = new Vector3(...this.side).applyQuaternion(back).toArray() as V3;
    const v = new Vector3();
    let free = false;
    CELLS.forEach((_, i) => {
      const want = i === this.hover ? 0.3 : 0;
      this.out[i] += (want - this.out[i]) * (calm() ? 1 : 1 - Math.exp(-dt * 13));
      const o = this.out[i];
      v.set(HOME[i][0] + this.outSide[i][0] * o, HOME[i][1] + this.outSide[i][1] * o, HOME[i][2] + this.outSide[i][2] * o).applyQuaternion(turn);
      this.pose[i] = { p: v.toArray(), q: turn.toArray() as Q };
      const f = Math.min(1, o * 3);
      if (Math.abs(this.free.array[i] - f) > 0.003) (this.free.array[i] = f), (free = true);
    });
    if (free) this.free.needsUpdate = true;
  }

  /** The bricks fly home, the lowest rows first. */
  private assemble(dt: number): boolean {
    this.built += dt;
    const home = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), REST);
    const v = new Vector3();
    const q = new Quaternion();
    let done = true;
    CELLS.forEach(([x, y, z], i) => {
      const t = Math.min(1, Math.max(0, (this.built - (5 - y) * 0.11 - ((x + z) % 4) * 0.035) / 0.72));
      if (t < 1) done = false;
      const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      const { p, q: r } = this.from[i];
      v.set(...HOME[i]).applyQuaternion(home);
      // Over the others, not through them.
      const up = Math.sin(e * Math.PI) * 1.1;
      this.pose[i] = { p: [p[0] + (v.x - p[0]) * e, p[1] + (v.y - p[1]) * e + up, p[2] + (v.z - p[2]) * e + up * 0.8], q: q.set(...r).slerp(home, e).toArray() as Q };
      this.free.array[i] = 1 - Math.max(0, (t - 0.8) / 0.2);
    });
    this.free.needsUpdate = true;
    if (done) {
      this.state = 'whole';
      this.hero.classList.remove('is-fallen');
      this.tell();
    }
    return true;
  }

  // ---- the picture -----------------------------------------------------------------------------

  draw(): void {
    const m = new Matrix4();
    const [p, q, s] = [new Vector3(), new Quaternion(), new Vector3(1, 1, 1)];
    this.pose.forEach((o, i) => this.mesh.setMatrixAt(i, m.compose(p.set(...o.p), q.set(...o.q), s)));
    this.mesh.instanceMatrix.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    if (this.hover >= 0) this.label();
  }

  /** The file's name stands over its brick, inside the screen. */
  private label(): void {
    const name = $('[data-block-name]', this.hero)!;
    const v = new Vector3(...this.pose[this.hover].p).project(this.camera);
    const [w, h] = this.size;
    const x = Math.min(w - name.offsetWidth - 8, Math.max(8, ((v.x + 1) / 2) * w - name.offsetWidth / 2));
    name.style.transform = `translate(${Math.round(x)}px, ${Math.round(((1 - v.y) / 2) * h - 0.95 / this.unit - name.offsetHeight)}px)`;
  }

  /** The solid at rest, for the picture that stands in where it cannot be drawn: see DEVELOPMENT.md. */
  still(): string {
    this.yaw = REST;
    this.pitch = 0;
    this.settle(1);
    this.ground.visible = false;
    this.draw();
    this.ground.visible = true;
    return this.canvas.toDataURL('image/png');
  }
}

export async function mountBlock(): Promise<void> {
  const hero = $('[data-hero]');
  const canvas = hero && $<HTMLCanvasElement>('[data-block-canvas]', hero);
  if (!hero || !canvas) return;
  const block = await Block.make(hero, canvas).catch((e: Error) => (console.info('block: still picture instead,', e.message), null));
  if (block) hero.classList.add('is-live');
  (window as unknown as { block?: Block | null }).block = block;
}
