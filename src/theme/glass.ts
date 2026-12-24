// The page is a sheet of glass, and the other design is behind it. Strike it four times and it breaks.
// The first blow comes from a "Break the page" control or from Alt+B; while it is cracked, every
// click or tap strikes where it lands, and left alone the cracks close again. Escape closes them at
// once. The plain switch changes the design without any of this.
import { $$, applyTheme, calm, say, theme, type Theme } from '../ui/env';
import { Cracks } from './cracks';
import { fracture, type Fracture, type Pt } from './fracture';
import { createShards, type Shards } from './shards';
import { snapshot, warm } from './snapshot';

export const HITS = 4;
const REACH = [0.16, 0.34, 0.62, 3];
const HEAL = 5000;

let hits = 0;
let sheet: Fracture | null = null;
let cracks: Cracks | null = null;
let cover: HTMLElement | null = null;
let busy = false;
let timer = 0;
let seed = 1;
let pointer: Pt | null = null;

const other = (t: Theme): Theme => (t === 'source' ? 'binary' : 'source');
const NAMES: Record<Theme, string> = { source: 'Source', binary: 'Binary' };
const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
const show = () => {
  document.documentElement.dataset.hits = String(hits);
  for (const p of $$('.pips')) [...p.children].forEach((c, i) => c.classList.toggle('on', i < hits));
  for (const b of $$('[data-left]')) b.textContent = hits ? `${HITS - hits} more, or Esc to mend it` : '';
  document.documentElement.classList.toggle('is-hit', hits > 0);
};

/** The plain change. */
export async function change(to: Theme = other(theme())): Promise<void> {
  if (busy) return;
  clear();
  if (document.startViewTransition && !calm()) await document.startViewTransition(() => applyTheme(to)).finished.catch(() => {});
  else applyTheme(to);
  say(`The site now shows ${NAMES[to]}.`);
}

function clear(): void {
  clearTimeout(timer);
  cracks?.destroy();
  cracks = null;
  cover?.remove();
  cover = null;
  sheet = null;
  hits = 0;
  show();
}

async function heal(): Promise<void> {
  if (!cracks || busy) return;
  const c = cracks;
  hits = 0;
  show();
  cover?.remove();
  cover = null;
  cracks = null;
  sheet = null;
  clearTimeout(timer);
  await c.heal();
  c.destroy();
  say('The cracks have closed.');
}

async function shatter(at: Pt): Promise<void> {
  busy = true;
  const from = theme();
  const to = other(from);
  let shards: Shards | null = null;
  try {
    const began = performance.now();
    const color = accent();
    shards = await createShards(sheet!, await snapshot(Math.min(devicePixelRatio || 1, 1.5)), at, from, [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255), seed);
    // The last cracks are still running while the picture is taken; let them reach the edges.
    await new Promise((r) => setTimeout(r, Math.max(0, 300 - (performance.now() - began))));
    const s = shards;
    s.canvas.className = 'fx-layer';
    s.canvas.setAttribute('aria-hidden', 'true');
    s.canvas.setAttribute('data-no-snapshot', '');
    s.draw(0);
    document.body.append(s.canvas);
    // The glass has to be on the screen before the page behind it changes.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    s.draw(0);
    cracks?.destroy();
    cracks = null;
    cover?.remove();
    cover = null;
    hits = 0;
    show();
    applyTheme(to);
    await new Promise<void>((done) => {
      const begun = performance.now();
      const step = (now: number) => {
        const t = Math.max(0, now - begun) / 1000;
        s.draw(Math.min(t, s.duration));
        if (t < s.duration) requestAnimationFrame(step);
        else done();
      };
      requestAnimationFrame(step);
    });
  } catch (e) {
    console.info('glass: changed plainly,', (e as Error).message);
    if (theme() !== to) applyTheme(to);
  } finally {
    shards?.destroy();
    busy = false;
    clear();
    say(`The glass broke. The site now shows ${NAMES[to]}.`);
  }
}

export function strike(at?: Pt): void {
  if (busy) return;
  const w = document.documentElement.clientWidth;
  const h = innerHeight;
  const p: Pt = at ?? [w * (0.3 + Math.random() * 0.4), h * (0.3 + Math.random() * 0.4)];
  if (!sheet || !cracks) {
    warm();
    seed = Math.floor(Math.random() * 1e9);
    sheet = fracture(w, h, p, Math.round(Math.max(46, Math.min(130, (w * h) / 10500))), seed);
    cracks = new Cracks(sheet, theme(), accent(), calm());
    cover = document.createElement('div');
    cover.className = 'glass-cover';
    cover.setAttribute('data-no-snapshot', '');
    cover.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      strike([e.clientX, e.clientY]);
    });
    document.body.append(cover);
  }
  hits++;
  show();
  cracks.hit(p, Math.hypot(w, h) * REACH[hits - 1], seed + hits, hits >= HITS ? 1 : 0.8);
  if (!calm()) document.querySelector('main')?.animate([{ translate: '0 0' }, { translate: `${Math.random() * 4 - 2}px ${2 + hits}px` }, { translate: '0 0' }], { duration: 130, easing: 'ease-out' });
  clearTimeout(timer);
  if (hits < HITS) {
    timer = window.setTimeout(heal, HEAL);
    say(`Hit ${hits} of ${HITS}. Strike again to break the glass, or press Escape to mend it.`);
  } else if (calm()) {
    // Reduced motion: the same four blows, and then a cut.
    const to = other(theme());
    clear();
    applyTheme(to);
    say(`The glass broke. The site now shows ${NAMES[to]}.`);
  } else void shatter(p);
}

export function mountGlass(): void {
  addEventListener('pointermove', (e) => (pointer = [e.clientX, e.clientY]), { passive: true });
  document.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest?.<HTMLElement>('[data-strike], [data-theme-set]');
    if (!t) return;
    if (t.dataset.themeSet) return void (t.dataset.themeSet !== theme() && change(t.dataset.themeSet as Theme));
    // A key press has no place: it strikes somewhere near the middle.
    const me = e as MouseEvent;
    strike(me.detail ? [me.clientX, me.clientY] : undefined);
  });
  document.addEventListener('pointerover', (e) => (e.target as HTMLElement).closest?.('[data-strike]') && warm());
  addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && hits && !busy) {
        e.stopImmediatePropagation();
        void heal();
      }
      if (!e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      if (e.code === 'KeyB') (e.preventDefault(), strike(pointer ?? undefined));
      if (e.code === 'KeyT') (e.preventDefault(), void change());
    },
    true,
  );
  const sync = () => $$('[data-theme-set]').forEach((s) => s.setAttribute('aria-pressed', String(s.dataset.themeSet === theme())));
  document.addEventListener('themechange', sync);
  sync();
  // The cracks belong to this size of the window.
  let w = innerWidth;
  addEventListener('resize', () => {
    if (Math.abs(innerWidth - w) > 1 && !busy) clear();
    w = innerWidth;
  });
  show();
}
