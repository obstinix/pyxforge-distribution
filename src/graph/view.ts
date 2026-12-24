// Connects the graph to the page: pointer, touch and keyboard, the panel about a package, scrolling
// through the parts of the work, the theme, and rest when nobody is looking.
import graphJson from '../data/graph.json';
import sheetsUrl from '../data/sheets.json?url';
import { clamp, lerp, type Vec3 } from '../gl/gl';
import { calm, say, theme, type Theme } from '../ui/env';
import { LOOKS } from './looks';
import { Scene, type Held, type Pose, type Room } from './scene';
import { GROUP_NAMES, type GraphData, type Group, type SheetData } from './types';

export const graph = graphJson as unknown as GraphData;
const sourceOf = (path: string) => `${graph.repo}/tree/${graph.tag ?? graph.commit}/${path}`;

export interface Stop {
  /** The element whose middle, at the middle of the screen, means the camera is here. */
  el: HTMLElement;
  pose: (scene: Scene) => Pose;
  group: Group | null;
}
export interface Options {
  pose: (scene?: Scene) => Pose;
  stops?: Stop[];
  /** Where to put the package's panel. Without one, `onPick` is told which package was clicked. */
  panel?: HTMLElement;
  onPick?: (node: number) => void;
  onChoose?: (node: number) => void;
  /** Called with the part of the work the page has come to. */
  onStop?: (group: Group | null) => void;
  /** What the page holds in front of the graph at the moment: the app's window, and some packages. */
  held?: (scene: Scene) => Held | null;
  /** Something solid between two parts of the page: while it fills the screen nothing is drawn. */
  cover?: HTMLElement;
  /** Called when the window is clicked. */
  onScreen?: () => void;
  /** What the panel and the controls cover while a package is open. */
  room: () => Room;
}

/** Where the camera stands when everything lies on the floor. */
const FALLEN: Pick<Pose, 'at' | 'far' | 'pitch'> = { at: [2, -47, 4], far: 78, pitch: 0.34 };

export class View {
  readonly scene: Scene;
  readonly canvas: HTMLCanvasElement;
  private visible = false;
  private covered = false;
  private frame = 0;
  private last = 0;
  private slow = 0;
  private samples = 0;
  private quality = 1;
  private pointers = new Map<number, { x: number; y: number }>();
  private dirty = 2;

  static async mount(host: HTMLElement, options: Options): Promise<View | null> {
    const canvas = host.querySelector('canvas')!;
    try {
      const sheets = (await (await fetch(sheetsUrl)).json()) as SheetData;
      const scene = await Scene.make(canvas, graph, sheets, LOOKS, options.pose(), !!options.held);
      return new View(host, scene, options);
    } catch (e) {
      console.info('graph: still picture instead,', (e as Error).message);
      return null;
    }
  }

  private constructor(readonly host: HTMLElement, scene: Scene, readonly o: Options) {
    this.scene = scene;
    this.canvas = scene.canvas;
    scene.mix = scene.mixGoal = theme() === 'binary' ? 1 : 0;
    if (calm()) {
      scene.arrive = 1;
      scene.compile = 0;
      scene.still = true;
    }
    if (o.held) scene.held = () => o.held!(scene);
    host.classList.add('is-live');
    new ResizeObserver(() => this.resize()).observe(this.canvas);
    this.resize();
    new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      this.wake();
    }).observe(this.canvas);
    document.addEventListener('visibilitychange', () => this.wake());
    document.addEventListener('themechange', (e) => this.turnTo((e as CustomEvent<Theme>).detail));
    this.pointer();
    this.keys();
    if (o.stops?.length) addEventListener('scroll', () => this.travel(), { passive: true });
    this.travel(true);
    host.querySelectorAll<HTMLButtonElement>('[data-graph-do]').forEach((b) => b.addEventListener('click', () => this.act(b.dataset.graphDo!)));
    // On a phone the controls wait behind one button.
    const tools = host.querySelector<HTMLElement>('[data-tools]');
    tools?.querySelector('[data-tools-open]')?.addEventListener('click', (e) => {
      const on = tools.classList.toggle('is-open');
      (e.currentTarget as HTMLElement).setAttribute('aria-expanded', String(on));
    });
    (this.canvas as HTMLCanvasElement & { capture?: (t: Theme) => string }).capture = (t) => this.capture(t);
  }

  // ---- drawing --------------------------------------------------------------------------

  private resize(): void {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width) return;
    const max = r.width < 700 ? 2 : 1.75;
    this.scene.resize(this.canvas.clientWidth, this.canvas.clientHeight, Math.max(0.75, Math.min(max, devicePixelRatio || 1) * this.quality));
    this.dirty = 2;
    if (this.scene.chosen < 0) this.travel();
    this.wake();
  }

  wake(): void {
    this.dirty = Math.max(this.dirty, 2);
    if (!this.frame && this.visible && !this.covered && !document.hidden) {
      this.last = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    }
  }

  private tick = (now: number): void => {
    this.frame = 0;
    if (!this.visible || this.covered || document.hidden) return;
    const ms = now - this.last;
    this.last = now;
    this.govern(ms);
    if (calm()) {
      // Reduced motion: every change is a cut, and nothing moves by itself.
      this.scene.jump();
      this.scene.mix = this.scene.mixGoal;
      for (let i = 0; i < (this.scene.sim.moving ? 12 : 1); i++) this.scene.update(0.05);
      this.scene.draw();
      if (this.scene.sim.moving || --this.dirty > 0 || this.scene.fading) this.frame = requestAnimationFrame(this.tick);
      return;
    }
    this.scene.update(Math.min(0.05, ms / 1000));
    this.scene.draw();
    this.frame = requestAnimationFrame(this.tick);
  };

  /** Draws less when pictures come too slowly: first fewer pixels, then fewer characters. */
  private govern(ms: number): void {
    if (ms > 250) return;
    this.samples++;
    if (ms > 21) this.slow++;
    if (this.samples < 50) return;
    const bad = this.slow / this.samples > 0.4;
    this.samples = this.slow = 0;
    if (!bad || this.quality <= 0.5) return;
    this.quality -= 0.17;
    this.scene.detail = Math.max(0.45, this.scene.detail - 0.2);
    this.resize();
  }

  private turnTo(t: Theme): void {
    this.scene.mixGoal = t === 'binary' ? 1 : 0;
    this.wake();
  }

  /** The picture as it is now, in either design: for the glass that breaks over the page. */
  capture(t: Theme): string {
    const s = this.scene;
    const was = s.mix;
    s.mix = t === 'binary' ? 1 : 0;
    s.draw();
    const url = this.canvas.toDataURL('image/webp', 0.9);
    s.mix = was;
    s.draw();
    return url;
  }

  // ---- where the camera is --------------------------------------------------------------

  private base: Pose | null = null;
  /** Follows the page: between two parts of the text the camera is between their two places. */
  travel(jump = false): void {
    const c = this.o.cover?.getBoundingClientRect();
    this.covered = !!c && c.top <= this.canvas.getBoundingClientRect().top && c.bottom >= innerHeight;
    const stops = this.o.stops;
    const home = this.o.pose(this.scene);
    let pose = home;
    let group: Group | null = null;
    if (stops?.length) {
      const mid = innerHeight / 2;
      const at = stops.map((s) => {
        const r = s.el.getBoundingClientRect();
        return r.top + r.height / 2 - mid;
      });
      let i = at.findIndex((y) => y > 0);
      if (i < 0) i = stops.length;
      const a = i > 0 ? stops[i - 1] : null;
      const b = stops[Math.min(i, stops.length - 1)];
      if (!a) pose = stops[0].pose(this.scene);
      else if (i >= stops.length) pose = a.pose(this.scene);
      else {
        const t = clamp(-at[i - 1] / (at[i] - at[i - 1]), 0, 1);
        const e = t * t * (3 - 2 * t);
        const [p, q] = [a.pose(this.scene), b.pose(this.scene)];
        const [ps, qs] = [p.shift ?? [0, 0], q.shift ?? [0, 0]];
        // Between two places the camera draws back a little, to show how they are joined.
        pose = { at: [0, 1, 2].map((k) => lerp(p.at[k], q.at[k], e)) as Vec3, yaw: lerp(p.yaw, q.yaw, e), pitch: lerp(p.pitch, q.pitch, e), far: lerp(p.far, q.far, e) + Math.sin(e * Math.PI) * 22, shift: [lerp(ps[0], qs[0], e), lerp(ps[1], qs[1], e)] };
      }
      const near = stops[at.reduce((best, y, k) => (Math.abs(y) < Math.abs(at[best]) ? k : best), 0)];
      group = near.group;
      this.o.onStop?.(group);
    }
    if (this.scene.chosen >= 0) {
      // Reading on closes the package.
      const moved = this.openedAt !== null && Math.abs(scrollY - this.openedAt) > 90;
      if (!moved) return;
      this.choose(-1, false);
    }
    this.scene.lit = this.scene.sim.gravity ? null : group;
    this.base = pose;
    this.hush();
    // What has fallen is looked at where it lies.
    this.scene.go(this.scene.sim.gravity ? { ...pose, ...FALLEN, shift: [Math.min(0, (pose.shift?.[0] ?? 0) * 1.12), 0] } : pose, 4.5);
    if (jump) this.scene.jump();
    this.wake();
  }

  /** Finds where the page's words stand over the picture. */
  private hush(): void {
    const c = this.canvas.getBoundingClientRect();
    this.scene.quiet = [...document.querySelectorAll('[data-quiet]')]
      .map((q) => q.getBoundingClientRect())
      .filter((r) => r.width && r.bottom > c.top && r.top < c.bottom)
      .map((r) => [r.left - c.left - 8, r.top - c.top - 8, r.right - c.left + 8, r.bottom - c.top + 8]);
  }

  /** Somebody has taken the graph in hand: its controls are of use now. */
  private moved(): void {
    this.host.classList.add('is-moved');
  }

  home(): void {
    this.host.classList.remove('is-moved');
    this.choose(-1, false);
    if (this.base) this.scene.go(this.base, 3);
    this.wake();
  }

  // ---- a package ------------------------------------------------------------------------

  private openedAt: number | null = null;
  private opener: HTMLElement | null = null;

  choose(i: number, fly = true): void {
    if (!this.o.panel) return void (i >= 0 && this.o.onPick?.(i));
    const s = this.scene;
    const was = s.chosen;
    if (i === was) return;
    s.chosen = i;
    s.hover = -1;
    if (i >= 0) s.quiet = [];
    else this.hush();
    const { panel } = this.o as { panel: HTMLElement };
    if (i < 0) {
      panel.hidden = true;
      this.openedAt = null;
      if (panel.contains(document.activeElement)) (this.opener?.isConnected ? this.opener : this.canvas).focus({ preventScroll: true });
      if (fly && this.base) s.go(this.base, 3);
    } else {
      if (was < 0) this.opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : this.canvas;
      this.fill(i);
      panel.hidden = false;
      this.openedAt = scrollY;
      s.release();
      if (fly) s.go(s.poseFor(i, this.o.room()), 3.2);
      const n = graph.nodes[i];
      say(`${n.path}. ${n.about} ${s.neighbours(i).size - 1} connections.`);
    }
    this.o.onChoose?.(i);
    this.wake();
  }

  private fill(i: number): void {
    const n = graph.nodes[i];
    const { panel } = this.o as { panel: HTMLElement };
    panel.dataset.group = n.group;
    const q = (k: string) => panel.querySelector<HTMLElement>(`[data-p="${k}"]`)!;
    q('name').textContent = n.path;
    q('group').textContent = GROUP_NAMES[n.group];
    q('about').textContent = n.about;
    q('facts').textContent = `${n.files.length} ${n.files.length === 1 ? 'file' : 'files'}, ${n.lines.toLocaleString('en')} lines, ${n.tests ? `${n.tests.toLocaleString('en')} lines of tests` : 'no tests of its own'}`;
    (q('source') as HTMLAnchorElement).href = sourceOf(n.path);
    const list = (key: string, ids: number[], none: string) => {
      const ul = q(key);
      ul.replaceChildren(
        ...ids.map((j) => {
          const li = document.createElement('li');
          const b = document.createElement('button');
          b.type = 'button';
          b.dataset.group = graph.nodes[j].group;
          b.textContent = graph.nodes[j].path.replace(/^internal\//, '');
          b.addEventListener('click', () => this.choose(j));
          for (const [e, v] of [['pointerenter', j], ['focus', j], ['pointerleave', -1], ['blur', -1]] as const) b.addEventListener(e, () => ((this.scene.hover = v), this.wake()));
          li.append(b);
          return li;
        }),
      );
      if (!ids.length) ul.append(Object.assign(document.createElement('li'), { textContent: none, className: 'dim' }));
    };
    list('uses', graph.links.filter((l) => l[0] === i).map((l) => l[1]), 'Nothing of PyxForge: it stands alone.');
    list('usedby', graph.links.filter((l) => l[1] === i).map((l) => l[0]), 'Nothing: it is a program of its own.');
    const files = q('files');
    files.replaceChildren(
      ...n.files
        .map(([name, lines], k) => ({ name, lines, k }))
        .reverse()
        .map(({ name, lines, k }) => {
          const li = document.createElement('li');
          const a = document.createElement('a');
          a.href = `${sourceOf(n.path).replace('/tree/', '/blob/')}/${name}`;
          a.textContent = name;
          li.append(a, Object.assign(document.createElement('span'), { textContent: lines.toLocaleString('en') }));
          const sheet = this.scene.sheetOf(i, k);
          li.addEventListener('pointerenter', () => ((this.scene.hotSheet = sheet), this.wake()));
          li.addEventListener('pointerleave', () => ((this.scene.hotSheet = -1), this.wake()));
          a.addEventListener('focus', () => ((this.scene.hotSheet = sheet), this.wake()));
          a.addEventListener('blur', () => ((this.scene.hotSheet = -1), this.wake()));
          return li;
        }),
    );
    panel.querySelector('.package-body')!.scrollTop = 0;
  }

  // ---- hands ----------------------------------------------------------------------------

  act(what: string): void {
    const s = this.scene;
    if (what === 'in') s.zoom(0.72);
    else if (what === 'out') s.zoom(1.38);
    else if (what === 'home') this.home();
    else if (what === 'close') this.choose(-1);
    this.wake();
  }

  /** Every package falls to the floor, or goes home. */
  drop(on: boolean): void {
    const s = this.scene;
    s.sim.setGravity(on);
    if (on) {
      this.choose(-1, false);
      s.go(FALLEN, 2);
    } else if (this.base) s.go(this.base, 2);
    this.travel();
    this.wake();
  }

  private pointer(): void {
    const c = this.canvas;
    const s = this.scene;
    const at = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    let node = -1;
    let travelled = 0;
    let pinch = 0;
    // A package that is held comes forward, in front of the others.
    let plane: Vec3 = [0, 0, 0];
    const hold = (p: { x: number; y: number }) => (s.sim.hold = s.under(p.x, p.y, plane));
    c.addEventListener('pointerdown', (e) => {
      if (e.button > 1) return;
      const p = at(e);
      this.pointers.set(e.pointerId, p);
      try {
        c.setPointerCapture(e.pointerId);
      } catch {
        // The pointer may already be gone.
      }
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
        s.sim.held = -1;
        travelled = 99;
        return;
      }
      travelled = 0;
      node = s.onScreen(p.x, p.y) ? -1 : s.pick(p.x, p.y, e.pointerType === 'touch' ? 10 : 0);
      if (node >= 0 && e.pointerType !== 'touch') {
        s.sim.held = node;
        const at = s.sim.pos[node];
        plane = [0, 1, 2].map((k) => at[k] + (s.eye[k] - at[k]) * 0.3) as Vec3;
        s.sim.hold = [...at];
      }
      this.wake();
    });
    c.addEventListener('pointermove', (e) => {
      const p = at(e);
      const was = this.pointers.get(e.pointerId);
      if (!was) {
        if (e.pointerType === 'touch') return;
        const screen = s.onScreen(p.x, p.y);
        const over = screen ? -1 : s.pick(p.x, p.y);
        if (over !== s.hover || screen !== s.screenLit) {
          s.hover = over;
          s.screenLit = screen;
          c.style.cursor = over >= 0 || screen ? 'pointer' : 'grab';
          this.wake();
        }
        return;
      }
      this.pointers.set(e.pointerId, p);
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) s.zoom(pinch / Math.max(20, d));
        pinch = d;
        return;
      }
      const dx = p.x - was.x;
      const dy = p.y - was.y;
      travelled += Math.abs(dx) + Math.abs(dy);
      if (s.sim.held >= 0) {
        if (travelled > 4) {
          c.style.cursor = 'grabbing';
          hold(p);
        }
      } else {
        if (e.shiftKey || e.buttons === 4) s.pan(dx, dy);
        else s.turn(dx, e.pointerType === 'touch' ? dy * 0.4 : dy);
        if (travelled > 12) this.moved();
      }
      this.wake();
    });
    const end = (e: PointerEvent) => {
      if (!this.pointers.delete(e.pointerId)) return;
      s.sim.held = -1;
      pinch = 0;
      c.style.cursor = 'grab';
      if (e.type === 'pointerup' && travelled < 7 && !this.pointers.size) {
        const p = at(e);
        if (node < 0 && s.onScreen(p.x, p.y)) this.o.onScreen?.();
        else this.choose(node >= 0 ? node : -1);
      }
      this.wake();
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', () => {
      if (!this.pointers.size && s.hover >= 0) {
        s.hover = -1;
        this.wake();
      }
    });
    c.addEventListener('dblclick', (e) => e.preventDefault());
    // The wheel scrolls the page. With Ctrl, which a pinch on a touchpad also sends, it zooms.
    c.addEventListener(
      'wheel',
      (e) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        s.zoom(Math.exp(clamp(e.deltaY, -60, 60) * 0.0062));
        this.moved();
        this.wake();
      },
      { passive: false },
    );
  }

  private keys(): void {
    // The ring around the graph is for somebody who works it with keys, not for one who clicked it.
    const stage = this.canvas.parentElement!;
    let tabbed = false;
    addEventListener('keydown', (e) => (tabbed = e.key === 'Tab'), true);
    addEventListener('pointerdown', () => ((tabbed = false), stage.removeAttribute('data-keys')), true);
    this.canvas.addEventListener('focus', () => tabbed && stage.setAttribute('data-keys', ''));
    this.canvas.addEventListener('keydown', () => stage.setAttribute('data-keys', ''));
    const s = this.scene;
    // Tab order through the packages: by part of the work, then by size.
    const order = graph.nodes.map((_, i) => i).sort((a, b) => Object.keys(GROUP_NAMES).indexOf(graph.nodes[a].group) - Object.keys(GROUP_NAMES).indexOf(graph.nodes[b].group) || graph.nodes[b].lines - graph.nodes[a].lines);
    this.canvas.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const step = (by: number) => {
        const from = order.indexOf(s.chosen >= 0 ? s.chosen : s.hover);
        this.choose(order[(from + by + order.length + (from < 0 && by < 0 ? 1 : 0)) % order.length]);
      };
      const act: Record<string, () => void> = {
        ArrowLeft: () => (e.shiftKey ? s.pan(40, 0) : s.turn(48, 0)),
        ArrowRight: () => (e.shiftKey ? s.pan(-40, 0) : s.turn(-48, 0)),
        ArrowUp: () => (e.shiftKey ? s.pan(0, 40) : s.turn(0, 32)),
        ArrowDown: () => (e.shiftKey ? s.pan(0, -40) : s.turn(0, -32)),
        '+': () => s.zoom(0.8),
        '=': () => s.zoom(0.8),
        '-': () => s.zoom(1.25),
        '0': () => this.home(),
        Home: () => this.home(),
        n: () => step(1),
        p: () => step(-1),
        '.': () => step(1),
        ',': () => step(-1),
        Enter: () => (s.chosen >= 0 ? this.o.panel?.querySelector<HTMLElement>('a, button')?.focus() : step(1)),
      };
      if (e.key === 'Escape' && s.chosen >= 0) {
        e.stopPropagation();
        this.choose(-1);
        return;
      }
      const f = act[e.key];
      if (!f) return;
      e.preventDefault();
      f();
      this.wake();
    });
    this.o.panel?.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      this.choose(-1);
    });
  }
}
