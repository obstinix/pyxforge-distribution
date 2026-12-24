// The drawer: a tab that hangs from the upper edge of the screen. Pulled or pressed, the same outline grows
// into a wide sheet with the tab at its lower edge; it can be caught half way, and pushed back up. It holds
// the ways to the other pages, or the search.
import { ascii, type Region } from './ascii';
import { $, $$, calm } from './env';
import { mountFind } from './find';
import { HOLLOW, outline } from './outline';
import { Spring } from './spring';

type Holds = 'menu' | 'find';

export function mountDrawer(): void {
  const drawer = $('[data-drawer]');
  if (!drawer) return;
  const svg = $<SVGSVGElement>('[data-drawer-shape]', drawer)!;
  const path = svg.querySelector('path')!;
  const sheet = $('[data-drawer-sheet]', drawer)!;
  const menu = $('[data-drawer-menu]', drawer)!;
  const find = $('[data-drawer-find]', drawer)!;
  const tab = $<HTMLButtonElement>('[data-drawer-tab]', drawer)!;
  const root = document.documentElement;
  /** How far it is pulled out, and how wide it is: the width is a little ahead when it opens. */
  const high = new Spring(0, 14, 0.82, 0.4);
  const wide = new Spring(0, 16.5, 0.92, 0.002);
  let holds: Holds = 'menu';
  let open = false;
  let full = 0;
  let raf = 0;
  let last = 0;
  let back: HTMLElement | null = null;

  /** How high the sheet has to be for what it holds. */
  const measure = () => {
    full = Math.min((holds === 'menu' ? menu : find).offsetHeight, (visualViewport?.height ?? innerHeight) - tab.offsetHeight - 12);
    sheet.style.height = `${full}px`;
    if (open) high.goal = full;
  };
  const draw = () => {
    const W = root.clientWidth;
    const sheetWide = sheet.offsetWidth;
    const th = tab.offsetHeight;
    const h = Math.max(0, high.x);
    const w = tab.offsetWidth + 2 * HOLLOW + (sheetWide - tab.offsetWidth - 2 * HOLLOW) * Math.max(0, wide.x);
    path.setAttribute('d', outline(W / 2, w, h, tab.offsetWidth, th));
    tab.style.transform = `translate(-50%, ${h}px)`;
    // The sheet comes down with the edge it hangs on, and is cut to the outline.
    sheet.style.transform = `translate(-50%, ${h - full}px)`;
    const cut = (sheetWide - w) / 2;
    sheet.style.clipPath = `inset(${full - h}px ${Math.max(0, cut)}px 0 ${Math.max(0, cut)}px)`;
    const far = full ? Math.min(1.05, h / full) : 0;
    root.style.setProperty('--pulled', far.toFixed(4));
  };
  const tick = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const [a, b] = [high.step(dt), wide.step(dt)];
    draw();
    if (a || b) raf = requestAnimationFrame(tick);
    else if (!open) shut();
  };
  const run = () => {
    if (calm()) {
      high.jump(high.goal);
      wide.jump(wide.goal);
      draw();
      if (!open) shut();
      return;
    }
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  /** Once it is back in its place nothing of it can be reached any more. */
  const shut = () => {
    sheet.inert = true;
    root.classList.remove('is-pulled', 'is-seeking');
    root.style.removeProperty('--pulled');
  };
  /** Before it moves: what is on the page steps back from the middle of the window. */
  const ready = (what: Holds) => {
    holds = what;
    menu.hidden = what !== 'menu';
    find.hidden = what !== 'find';
    sheet.inert = false;
    root.classList.add('is-pulled');
    // What is typed is written behind the page: the page makes room for it. Without the picture it stays.
    root.classList.toggle('is-seeking', what === 'find' && !!ascii);
    root.style.setProperty('--mid', `${scrollY + innerHeight / 2}px`);
    measure();
  };

  const finder = mountFind(find, { grown: () => (measure(), run()), close: () => close(), tab });

  function pull(what: Holds): void {
    if (!open) back = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : tab;
    ready(what);
    open = true;
    high.goal = full;
    wide.goal = 1;
    tab.setAttribute('aria-expanded', 'true');
    tab.textContent = 'Close';
    run();
    if (what === 'find') finder.start();
    else {
      finder.stop();
      // The keyboard goes with it; a mouse has its own place.
      if (tab.matches(':focus-visible') || document.activeElement === tab) $<HTMLElement>('a', menu)!.focus({ preventScroll: true });
    }
  }
  function close(focus = true): void {
    if (!open) return;
    open = false;
    high.goal = 0;
    wide.goal = 0;
    tab.setAttribute('aria-expanded', 'false');
    tab.textContent = 'Menu';
    ascii?.light(null);
    finder.stop();
    run();
    if (focus) (back?.isConnected ? back : tab).focus({ preventScroll: true });
    back = null;
  }

  // ---- hands ----------------------------------------------------------------------------------
  let grip: { id: number; y: number; from: number; at: number; speed: number; moved: number } | null = null;
  tab.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    grip = { id: e.pointerId, y: e.clientY, from: high.x, at: performance.now(), speed: 0, moved: 0 };
    tab.setPointerCapture(e.pointerId);
  });
  tab.addEventListener('pointermove', (e) => {
    if (!grip || grip.id !== e.pointerId) return;
    const by = e.clientY - grip.y;
    grip.moved = Math.max(grip.moved, Math.abs(by));
    if (grip.moved < 5) return;
    if (!root.classList.contains('is-pulled')) ready('menu');
    const now = performance.now();
    const want = grip.from + by;
    // Beyond its length it only gives a little.
    const x = want < 0 ? 0 : want > full ? full + (want - full) * 0.18 : want;
    grip.speed = grip.speed * 0.6 + ((x - high.x) / Math.max(4, now - grip.at)) * 1000 * 0.4;
    grip.at = now;
    high.jump(x);
    wide.goal = Math.min(1, (x / full) * 1.6);
    if (calm()) wide.jump(wide.goal);
    draw();
    run();
  });
  const drop = (e: PointerEvent) => {
    if (!grip || grip.id !== e.pointerId) return;
    const { moved, speed, at } = grip;
    grip = null;
    if (moved < 5) return;
    // It goes where it was thrown, or to the nearer end.
    const v = performance.now() - at > 90 ? 0 : speed;
    high.v = v;
    const out = Math.abs(v) > 350 ? v > 0 : high.x > full * 0.45;
    if (out === open && !out) shut();
    if (out) pull(holds);
    else if (open) close();
    else {
      high.goal = wide.goal = 0;
      run();
    }
    pulled = true;
  };
  let pulled = false; // the click that ends a pull is not a press
  tab.addEventListener('pointerup', drop);
  tab.addEventListener('pointercancel', drop);
  tab.addEventListener('click', () => {
    if (pulled) return void (pulled = false);
    if (open) close();
    else pull('menu');
  });
  $('[data-find]')!.addEventListener('click', () => (open && holds === 'find' ? close() : pull('find')));
  $('[data-find]')!.addEventListener('pointerenter', () => finder.warm(), { once: true });

  addEventListener('keydown', (e) => {
    const typing = (e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]');
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (open && holds === 'find') close();
      else pull('find');
    } else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      pull('find');
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab' && open) {
      // The keyboard stays inside: from the last back to the first.
      const all = [...$$<HTMLElement>('a[href], input', holds === 'menu' ? menu : find), tab];
      const i = all.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (i <= 0 ? all.length - 1 : i - 1) : i < 0 || i === all.length - 1 ? 0 : i + 1;
      e.preventDefault();
      all[next].focus();
    }
  });
  addEventListener('pointerdown', (e) => {
    if (!open || drawer.contains(e.target as Node) || (e.target as HTMLElement).closest('[data-find]')) return;
    close(false);
  });
  // Pointing at an entry lights its part of the picture.
  const light = (a: HTMLElement | null) => ascii?.light(a ? (a.dataset.light!.split(' ').map(Number) as Region) : null);
  for (const a of $$('[data-light]', menu)) {
    a.addEventListener('pointerenter', () => light(a));
    a.addEventListener('focus', () => light(a));
    a.addEventListener('pointerleave', () => light(null));
    a.addEventListener('blur', () => light(null));
    // A way to another place on this page would leave the drawer hanging.
    a.addEventListener('click', () => a.getAttribute('aria-current') && close());
  }
  addEventListener('resize', () => {
    measure();
    draw();
    if (open) run();
  });

  measure();
  shut();
  draw();
  drawer.classList.add('is-ready');

  // ---- the bar over a page that has been scrolled ---------------------------------------------
  const bar = $('[data-bar]')!;
  const passed = () => {
    root.classList.toggle('is-scrolled', scrollY > 8);
    bar.classList.toggle('is-past', scrollY > innerHeight * 0.72);
  };
  addEventListener('scroll', passed, { passive: true });
  passed();
}
