// The site's small motions, each one tied to what PyxForge is:
//
//   split-flap   [data-flap]: letters arrive the way a departure board's do, cycling through the
//                character set before they settle (the hero, chapter boards, the header counter).
//   text roll    links in the nav and the buttons roll their label up on hover, like a terminal line.
//   magnetic     the primary buttons lean toward a nearby pointer.
//   word reveal  [data-words]: a chapter's lede lights word by word as it is read into view.
//
// Every effect is an enhancement: without JavaScript the text is all there, and with reduced motion
// nothing moves (flaps settle at once, words are lit, buttons stay put).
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
// The label's first run of text is doubled; hover moves both up one line.
for (const el of document.querySelectorAll<HTMLElement>('.nav a, .btn, [data-roll]')) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
  const node = walker.nextNode() as Text | null;
  if (!node || node.parentElement?.closest('.roll, .seg, .sr-only')) continue;
  const text = node.textContent!.trim();
  const roll = document.createElement('span');
  roll.className = 'roll';
  roll.dataset.t = text;
  const inner = document.createElement('span');
  inner.textContent = text;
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

// ---- word reveal -----------------------------------------------------------------------------------
const ledes = [...document.querySelectorAll<HTMLElement>('[data-words]')];
if (ledes.length && !still) {
  const groups = ledes.map((el) => {
    const words: HTMLElement[] = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);
    for (const n of nodes) {
      const frag = document.createDocumentFragment();
      for (const part of n.textContent!.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) frag.append(part);
        else {
          const w = document.createElement('span');
          w.className = 'wd';
          w.textContent = part;
          frag.append(w);
          words.push(w);
        }
      }
      n.replaceWith(frag);
    }
    el.classList.add('words-on');
    return { el, words, lit: -1 };
  });
  let raf = 0;
  const update = () => {
    raf = 0;
    const h = innerHeight;
    for (const g of groups) {
      const r = g.el.getBoundingClientRect();
      if (r.bottom < -h || r.top > h * 2) continue;
      // lit from when the lede's top passes 88% of the screen to when its bottom passes 55%; a
      // pinned lede does not move, so it follows its pin's progress instead
      const pin = g.el.closest('[data-pin]')?.getBoundingClientRect();
      const p = pin ? (h * 0.75 - pin.top) / (h * 0.95) : (h * 0.88 - r.top) / Math.max(1, h * 0.88 - h * 0.55 + r.height);
      const n = Math.round(Math.max(0, Math.min(1, p)) * g.words.length);
      if (n === g.lit) continue;
      g.words.forEach((w, i) => w.classList.toggle('on', i < n));
      g.lit = n;
    }
  };
  const kick = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  update();
}
