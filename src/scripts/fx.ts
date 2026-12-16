// The site's small motions, each one tied to what PyxForge is:
//
//   split-flap   [data-flap]: letters arrive the way a departure board's do, cycling through the
//                character set before they settle (the hero, chapter boards, the header counter).
//   text roll    the buttons roll their label up on hover, like a terminal line (the nav takes a
//                colour change and an underline instead, #29).
//   magnetic     the primary buttons lean toward a nearby pointer.
//   lede fade    [data-fade]: a chapter's lede appears whole, in one short fade, as it comes into view.
//
// Every effect is an enhancement: without JavaScript the text is all there, and with reduced motion
// nothing moves (flaps settle at once, ledes are shown, buttons stay put).
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;

// ---- split-flap ------------------------------------------------------------------------------------
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const timers = new WeakMap<HTMLElement, number>();

/** Builds the tiles for an element's text once; the element keeps its text for assistive tech. */
const tiles = (el: HTMLElement, text: string) => {
  el.setAttribute('aria-label', text.replace(/\s+/g, ' ').trim());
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
  return out;
};

/** Plays a board: each tile cycles a few glyphs, left to right, then lands on its letter. */
export function flap(el: HTMLElement, text = el.dataset.flapText ?? el.textContent ?? '') {
  el.dataset.flapText = text;
  const ts = tiles(el, text);
  if (still) return;
  clearInterval(timers.get(el));
  const left = ts.map((t, i) => (/[A-Za-z0-9]/.test(t.dataset.c!) ? 3 + Math.floor(i * 0.9) + Math.floor(Math.random() * 4) : 0));
  ts.forEach((t, i) => {
    if (left[i]) t.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
  });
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
    if (!busy) clearInterval(id);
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
