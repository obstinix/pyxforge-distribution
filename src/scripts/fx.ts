// The site's small motions, each one tied to what PyxForge is:
//
//   split-flap   [data-flap]: letters arrive the way a departure board's do, cycling through the
//                character set before they settle (the hero, chapter boards, the header counter).
//   text roll    the buttons roll their label up on hover, like a terminal line (the nav takes a
//                colour change and an underline instead, #29).
//   magnetic     the primary buttons lean toward a nearby pointer.
//   pixel resolve  chapter and page titles arrive as coarse pixels and resolve to vector in 360 ms,
//                  six steps: the low level becoming the high level.
//   lede fade    [data-fade]: a chapter's lede appears whole, in one short fade, as it comes into view.
//
// Every effect is an enhancement: without JavaScript the text is all there, and with reduced motion
// nothing moves (flaps settle at once, ledes are shown, buttons stay put).
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;

// ---- split-flap ------------------------------------------------------------------------------------
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const timers = new WeakMap<HTMLElement, number>();

/** Builds the tiles for an element's text; a visually hidden copy keeps the text for assistive tech.
 *  (An aria-label would not do: it is not allowed on a span or a p with no role.) The copy is a <b>,
 *  appended last, so the tiles' :first-child and :last-of-type styles still find the tiles. */
const tiles = (el: HTMLElement, text: string) => {
  el.textContent = '';
  const out: HTMLElement[] = [];
  // words stay together so a line only breaks between them
  for (const word of text.split(/(\s+)/)) {
    if (!word) continue;
    if (/^\s+$/.test(word)) {
      el.append(word.includes('\n') ? document.createElement('br') : ' ');
      continue;
    }
    const w = document.createElement('span');
    w.className = 'flap-w';
    w.setAttribute('aria-hidden', 'true');
    for (const ch of word) {
      const t = document.createElement('span');
      t.className = 'flap';
      t.textContent = ch;
      t.dataset.c = ch;
      w.append(t);
      out.push(t);
    }
    el.append(w);
  }
  const said = document.createElement('b');
  said.className = 'sr-only';
  said.textContent = text.replace(/\s+/g, ' ').trim();
  el.append(said);
  return out;
};

/** Plays a board: each tile cycles a few glyphs, left to right, then lands on its letter. */
export function flap(el: HTMLElement, text = el.dataset.flapText ?? el.textContent ?? '') {
  el.dataset.flapText = text;
  const ts = tiles(el, text);
  if (still) return;
  clearInterval(timers.get(el));
  const left = ts.map((t, i) => (/[A-Za-z0-9]/.test(t.dataset.c!) ? 3 + Math.floor(i * 0.9) + Math.floor(Math.random() * 4) : 0));
  // each tile keeps its own letter's width while it cycles: the glyphs it passes through are wider
  // or narrower, and without this the letters after it (and the line breaks) moved with every flip
  // (the home page's layout shift on phones). Measured in one pass, before any glyph changes.
  const widths = ts.map((t) => t.getBoundingClientRect().width);
  ts.forEach((t, i) => {
    if (!left[i]) return;
    t.style.width = `${widths[i]}px`;
    t.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
  });
  const release = () => ts.forEach((t) => t.style.removeProperty('width'));
  const id = window.setInterval(() => {
    let busy = false;
    ts.forEach((t, i) => {
      if (!left[i]) return;
      left[i]--;
      busy = true;
      t.textContent = left[i] ? GLYPHS[Math.floor(Math.random() * GLYPHS.length)] : t.dataset.c!;
      t.classList.remove('tick');
      void t.offsetWidth;
      t.classList.add('tick');
    });
    if (!busy) {
      clearInterval(id);
      release();
    }
  }, 52);
  timers.set(el, id);
}

const boards = document.querySelectorAll<HTMLElement>('[data-flap]');
if (boards.length) {
  const io = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        flap(e.target as HTMLElement);
      }
    },
    { threshold: 0.4 },
  );
  boards.forEach((b) => {
    b.dataset.flapText = b.textContent ?? '';
    // boards marked "load" play as soon as the fonts are in; the rest when they come into view
    if (b.dataset.flap === 'load') void (document.fonts?.ready ?? Promise.resolve()).then(() => flap(b));
    else io.observe(b);
  });
}

// ---- text roll -------------------------------------------------------------------------------------
// The label's first run of text is doubled inside one block; hover moves that block up one line, a
// single transform, so the two copies can never drift apart mid-way (#29).
for (const el of document.querySelectorAll<HTMLElement>('.btn, [data-roll]')) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
  const node = walker.nextNode() as Text | null;
  if (!node || node.parentElement?.closest('.roll, .seg, .sr-only')) continue;
  const text = node.textContent!.trim();
  const roll = document.createElement('span');
  roll.className = 'roll';
  const inner = document.createElement('span');
  inner.textContent = text;
  inner.dataset.t = text;
  roll.append(inner);
  const lead = node.textContent!.match(/^\s*/)![0];
  const trail = node.textContent!.match(/\s*$/)![0];
  node.replaceWith(lead, roll, trail);
}

// ---- magnetic buttons ------------------------------------------------------------------------------
if (fine && !still) {
  const mags = [...document.querySelectorAll<HTMLElement>('[data-magnetic]')];
  let px = -1e4;
  let py = -1e4;
  let raf = 0;
  const state = mags.map(() => ({ x: 0, y: 0 }));
  const tick = () => {
    raf = 0;
    let moving = false;
    mags.forEach((m, i) => {
      const r = m.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = px - cx;
      const dy = py - cy;
      const reach = Math.max(r.width, r.height) * 0.5 + 60;
      const near = Math.abs(dx) < reach && Math.abs(dy) < reach * 0.8;
      const tx = near ? Math.max(-14, Math.min(14, dx * 0.22)) : 0;
      const ty = near ? Math.max(-10, Math.min(10, dy * 0.3)) : 0;
      const s = state[i];
      s.x += (tx - s.x) * 0.2;
      s.y += (ty - s.y) * 0.2;
      if (Math.abs(tx - s.x) > 0.1 || Math.abs(ty - s.y) > 0.1) moving = true;
      m.style.translate = `${s.x.toFixed(2)}px ${s.y.toFixed(2)}px`;
      m.style.setProperty('--mx', `${(s.x * 0.5).toFixed(2)}px`);
      m.style.setProperty('--my', `${(s.y * 0.5).toFixed(2)}px`);
    });
    if (moving) raf = requestAnimationFrame(tick);
  };
  if (mags.length) {
    addEventListener(
      'pointermove',
      (e) => {
        px = e.clientX;
        py = e.clientY;
        if (!raf) raf = requestAnimationFrame(tick);
      },
      { passive: true },
    );
    document.documentElement.addEventListener('pointerleave', () => {
      px = py = -1e4;
      if (!raf) raf = requestAnimationFrame(tick);
    });
  }
}

// ---- lede fade -------------------------------------------------------------------------------------
// Body copy is never tied to the scroll: a lede still below the screen fades in whole (280 ms) when
// it comes into view, and one already in view is simply there (#13).
const ledes = [...document.querySelectorAll<HTMLElement>('[data-fade]')];
if (ledes.length && !still && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    },
    { threshold: 0.15 },
  );
  for (const el of ledes) {
    if (el.getBoundingClientRect().top < innerHeight) continue;
    el.classList.add('fade');
    io.observe(el);
  }
}

// ---- pixel resolve ---------------------------------------------------------------------------------
// The one type effect (#10, #35). When a title comes into view it is drawn into a canvas over itself at
// 1/8 of its resolution and shown with nearest-neighbour scaling, then at 1/6, 1/4, 1/3 and 1/2, and at
// 360 ms the canvas goes and the real text is back: six steps of 60 ms. The HTML text is in the page
// the whole time (only its paint is hidden), and each word is drawn where the browser set it, in its
// own font, tracking and colour, so the last step lands on the text itself. The hero keeps its board.
const STEPS = [1 / 8, 1 / 6, 1 / 4, 1 / 3, 1 / 2];
const STEP_MS = 60;
const resolve = (h: HTMLElement) => {
  const box = h.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const pad = Math.ceil(parseFloat(getComputedStyle(h).fontSize) * 0.3); // room for overhangs
  const W = box.width + pad * 2;
  const H = box.height + pad * 2;
  const words: { t: string; x: number; y: number; font: string; ls: string; color: string }[] = [];
  const probe = document.createElement('canvas').getContext('2d')!;
  const range = document.createRange();
  const walker = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const cs = getComputedStyle(n.parentElement!);
    const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const ls = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    probe.font = font;
    const upper = cs.textTransform === 'uppercase';
    for (const m of n.data.matchAll(/\S+/g)) {
      range.setStart(n, m.index!);
      range.setEnd(n, m.index! + m[0].length);
      const r = range.getClientRects()[0];
      if (!r) continue;
      const t = upper ? m[0].toUpperCase() : m[0];
      // a text range's box starts at the font's ascent above the baseline
      words.push({ t, x: r.left - box.left + pad, y: r.top - box.top + pad + probe.measureText(t).fontBoundingBoxAscent, font, ls, color: cs.color });
    }
  }
  if (!words.length) return;
  const c = document.createElement('canvas');
  c.className = 'px-res';
  c.setAttribute('aria-hidden', 'true');
  c.style.cssText = `left:${-pad}px;top:${-pad}px;width:${W}px;height:${H}px`;
  const ctx = c.getContext('2d')!;
  const draw = (s: number) => {
    c.width = Math.max(1, Math.round(W * s));
    c.height = Math.max(1, Math.round(H * s));
    ctx.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
    for (const w of words) {
      ctx.font = w.font;
      ctx.letterSpacing = w.ls;
      ctx.fillStyle = w.color;
      ctx.fillText(w.t, w.x, w.y);
    }
  };
  if (getComputedStyle(h).position === 'static') h.style.position = 'relative';
  draw(STEPS[0]);
  h.append(c);
  h.classList.add('px-on');
  let i = 0;
  const timer = setInterval(() => {
    if (++i < STEPS.length) return draw(STEPS[i]);
    clearInterval(timer);
    c.remove();
    h.classList.remove('px-on');
  }, STEP_MS);
};
const titles = [...document.querySelectorAll<HTMLElement>('.h1, .display')].filter((h) => !h.hasAttribute('data-flap'));
if (titles.length && !still && 'IntersectionObserver' in window) {
  document.fonts.ready.then(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          io.unobserve(e.target);
          resolve(e.target as HTMLElement);
        }
      },
      { threshold: 0.5 },
    );
    titles.forEach((t) => io.observe(t));
  });
}
