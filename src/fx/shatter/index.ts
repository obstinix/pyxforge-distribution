// The breakable slab at the foot of every page. Five hits crack the page along one fracture and
// break it: the shards carry the Surface design away while Bedrock is already there behind them.
// In Bedrock the same slab raises the surface again. Without WebGL2 or with reduced motion the
// designs crossfade instead.
import { BED_COLORS, type ThemeName } from '../../lib/beds';
import { fracture, type Fracture, type Pt } from '../fracture';
import { applyTheme, calm, fadeTo, themeNow } from '../theme';
import { Cracks } from './cracks';
import { createShards, type Shards } from './shards';
import { holding, snapshot, warm } from './snapshot';

export const HITS = 5;
const REACH = [0.13, 0.24, 0.42, 0.7, 3];

export function initShatter(slab: HTMLButtonElement, status: HTMLElement): void {
  let hits = 0;
  let sheet: Fracture | null = null;
  let cracks: Cracks | null = null;
  let busy = false;
  let seed = 1;

  const say = (text: string) => (status.textContent = text);
  const show = () => {
    slab.dataset.hits = String(hits);
    slab.style.setProperty('--hits', String(hits));
  };
  const clear = () => {
    cracks?.destroy();
    cracks = null;
    sheet = null;
    hits = 0;
    show();
  };

  const view = () => ({ w: document.documentElement.clientWidth, h: window.innerHeight });
  const pieces = (w: number, h: number) => Math.round(Math.max(44, Math.min(120, (w * h) / 11000)));

  /** Runs the shards over the page, forwards (break) or backwards (repair). */
  const play = (s: Shards, back: boolean, midway: () => void) =>
    new Promise<void>((done) => {
      s.canvas.className = 'fx-layer';
      s.canvas.setAttribute('aria-hidden', 'true');
      s.canvas.setAttribute('data-no-snapshot', '');
      s.draw(back ? s.duration : 0);
      document.body.append(s.canvas);
      midway();
      const begun = performance.now();
      const length = back ? 1700 : s.duration * 1000;
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, now - begun) / length);
        // Backwards the shards arrive fast and settle.
        s.draw(back ? s.duration * (1 - t) ** 1.9 : t * s.duration);
        if (t < 1) requestAnimationFrame(step);
        else done();
      };
      requestAnimationFrame(step);
    });

  const breakPage = async (at: Pt) => {
    busy = true;
    let shards: Shards | null = null;
    try {
      const began = performance.now();
      const page = await snapshot('surface', scale(), slab);
      shards = createShards(sheet!, page, at, BED_COLORS.surface, seed);
      // The last cracks are still running while the picture is taken; let them reach the edges.
      await new Promise((r) => setTimeout(r, Math.max(0, 330 - (performance.now() - began))));
      await play(shards, false, () => {
        cracks?.destroy();
        cracks = null;
        holding(slab, () => applyTheme('bedrock'));
      });
    } catch (e) {
      console.info('shatter: crossfade instead,', (e as Error).message);
      cracks?.destroy();
      cracks = null;
      if (themeNow() !== 'bedrock') await fadeTo('bedrock');
    } finally {
      shards?.destroy();
      clear();
      busy = false;
      say('The surface broke. The site now shows Bedrock. Press again to raise the surface.');
    }
  };

  const repair = async (at: Pt) => {
    busy = true;
    say('Raising the surface.');
    let shards: Shards | null = null;
    let seams: Cracks | null = null;
    try {
      const { w, h } = view();
      const f = fracture(w, h, at, pieces(w, h), ++seed);
      shards = createShards(f, await snapshot('surface', scale(), slab), at, BED_COLORS.surface, seed);
      await play(shards, true, () => {});
      seams = new Cracks(f, 'surface');
      seams.hit(at, Math.hypot(w, h) * 1.4, seed, 1, true);
      const healed = seams.heal();
      holding(slab, () => applyTheme('surface'));
      shards.destroy();
      shards = null;
      await healed;
    } catch (e) {
      console.info('repair: crossfade instead,', (e as Error).message);
      if (themeNow() !== 'surface') await fadeTo('surface');
    } finally {
      shards?.destroy();
      seams?.destroy();
      clear();
      busy = false;
      say('The surface is whole again.');
    }
  };

  slab.addEventListener('click', (ev) => {
    if (busy) return;
    const box = slab.getBoundingClientRect();
    // Keyboard presses have no position: strike the slab somewhere near its middle.
    const keyed = ev.detail === 0;
    const at: Pt = keyed ? [box.left + box.width * (0.38 + Math.random() * 0.24), box.top + box.height * (0.35 + Math.random() * 0.3)] : [ev.clientX, ev.clientY];
    const theme: ThemeName = themeNow();
    if (calm()) {
      // Reduced motion: the same number of hits is not asked for, the change is a crossfade.
      void fadeTo(theme === 'surface' ? 'bedrock' : 'surface');
      say(theme === 'surface' ? 'The site now shows Bedrock.' : 'The site now shows Surface.');
      return;
    }
    if (theme === 'bedrock') return void repair(at);
    if (!sheet || !cracks) {
      warm();
      const { w, h } = view();
      seed = Math.floor(Math.random() * 1e9);
      sheet = fracture(w, h, at, pieces(w, h), seed);
      cracks = new Cracks(sheet, theme);
    }
    hits++;
    show();
    slab.animate([{ transform: 'none' }, { transform: `translate(${Math.random() * 6 - 3}px, 5px) rotate(${Math.random() - 0.5}deg)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
    const last = hits >= HITS;
    cracks.hit(at, Math.hypot(sheet.w, sheet.h) * REACH[Math.min(hits, HITS) - 1], seed + hits, last ? 1 : 0.8);
    if (last) void breakPage(at);
    else say(`Hit ${hits} of ${HITS}.`);
  });

  // The cracks belong to this size and this design of the page.
  addEventListener('resize', () => !busy && cracks && Math.abs((sheet?.w ?? 0) - view().w) > 1 && clear());
  document.addEventListener('themechange', () => !busy && clear());
  slab.addEventListener('pointerenter', warm, { once: true });
  slab.addEventListener('focus', warm, { once: true });
  show();
}

function scale(): number {
  return Math.min(2, devicePixelRatio || 1);
}
