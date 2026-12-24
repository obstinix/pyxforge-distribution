// What every page runs. The heavier parts (the palette, the glass, pictures as characters) are loaded
// when they are first needed or when the page has settled.
import { dropAll, looseCount, mountLoose, sendHome } from '../physics/loose';
import { mountGlass } from '../theme/glass';
import { mountCopy } from './copy';
import { $, $$, calm, say, theme } from './env';
import { mountSurfaces } from './surface';

mountCopy();
mountSurfaces();
mountLoose();
mountGlass();

// ---- gravity: the same for the panels and the graph --------------------------------------------
let down = false;
const showGravity = () => {
  for (const b of $$('[data-gravity]')) {
    b.setAttribute('aria-pressed', String(down));
    const label = b.querySelector('[data-label]') ?? b;
    label.textContent = down ? 'Turn gravity off' : 'Turn gravity on';
  }
  for (const b of $$('[data-gravity-link]')) b.textContent = down ? 'pick it all up' : 'let it all fall';
};
export function gravity(on = !down): void {
  down = on;
  document.documentElement.classList.toggle('is-down', on);
  let fell = 0;
  if (on) fell = dropAll();
  else sendHome();
  document.dispatchEvent(new CustomEvent('gravity', { detail: on }));
  if (on && !fell && !$('[data-graph]')) {
    // Nothing here has weight: say so, and leave the switch as it was.
    down = false;
    document.documentElement.classList.remove('is-down');
    say('This page has no panels to drop. The home page and Explore have.');
  } else say(on ? 'Gravity is on.' : 'Gravity is off, and everything is back in its place.');
  showGravity();
}
document.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest?.<HTMLElement>('[data-gravity], [data-gravity-link], [data-send-home], [data-palette], [data-zoom], [data-bytes]');
  if (!t) return;
  if (t.hasAttribute('data-gravity') || t.hasAttribute('data-gravity-link')) gravity();
  else if (t.hasAttribute('data-send-home')) down ? gravity(false) : sendHome();
  else if (t.hasAttribute('data-bytes')) bytes();
  else if (t.hasAttribute('data-zoom')) void import('./zoom').then((m) => m.zoom(t));
  else void openPalette(t.dataset.palette === 'menu');
});
document.addEventListener('loosechange', () => {
  const n = looseCount();
  for (const b of $$('[data-send-home]')) {
    b.hidden = n === 0;
    (b.querySelector('[data-label]') ?? b).textContent = n === 1 ? '1 panel is loose: send it home' : `${n} panels are loose: send them home`;
  }
  if (!n && down && !$('[data-graph].is-live')) (down = false), document.documentElement.classList.remove('is-down'), showGravity();
});

// ---- the command palette ------------------------------------------------------------------------
let leaving = false;
addEventListener('beforeunload', () => (leaving = true));
async function openPalette(menu = false): Promise<void> {
  try {
    (await import('./palette')).open(menu);
  } catch {
    // The module did not arrive: every page there is stands on the documentation's overview. Unless it
    // did not arrive because somebody is already on the way to another page.
    if (!leaving) location.href = $<HTMLAnchorElement>('.tab[href$="/docs"]')!.href;
  }
}
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    void openPalette();
  } else if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyG' && !e.repeat) {
    e.preventDefault();
    gravity();
  }
});
// With a keyboard it is a shortcut away, so it is there before it is asked for.
if (matchMedia('(pointer: fine)').matches) addEventListener('load', () => setTimeout(() => void import('./palette').catch(() => {}), 1200));
$('[data-palette]')?.addEventListener('pointerenter', () => void import('./palette').then((m) => m.warm()), { once: true });
document.addEventListener('site:gravity', () => gravity());

// ---- small screens: the strip at the foot leaves while somebody reads on, and comes back on the way up
{
  const strip = $('.status')!;
  let from = scrollY;
  addEventListener(
    'scroll',
    () => {
      if (Math.abs(scrollY - from) < 12) return;
      strip.classList.toggle('is-out', scrollY > from && scrollY > 120 && innerWidth < 960);
      from = scrollY;
    },
    { passive: true },
  );
}

// ---- strings: pulled along as the page is read ---------------------------------------------------
const strings = $$('[data-string]');
if (strings.length && !calm()) {
  const pull = () => {
    for (const s of strings) {
      const r = s.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) s.style.setProperty('--pull', String(Math.round((innerHeight - r.top) * 0.45)));
    }
  };
  addEventListener('scroll', pull, { passive: true });
  pull();
}

// ---- the page as a file: a heading carries its address in it -------------------------------------
const bytes = (at = 0) => void import('./bytes').then((m) => m.showBytes(at));
const heads = $$('main h2[data-addr]').filter((h) => !h.closest('.pane:not(.diff), .plist, .package, nav, aside, .ask'));
const address = (h: HTMLElement) => parseInt(h.dataset.addr!, 16);
heads.forEach((h, i) => {
  h.dataset.at = h.dataset.addr;
  // As long as it goes on: up to the next heading, or the end of the text.
  const end = heads[i + 1] ? address(heads[i + 1]) : address($('footer h2') ?? h) || address(h);
  h.dataset.size = Math.max(0, end - address(h)).toLocaleString('en');
  h.addEventListener('click', (e) => theme() === 'binary' && e.offsetY < 20 && bytes(address(h)));
});
document.addEventListener('site:bytes', () => bytes());

// ---- once the page has settled ------------------------------------------------------------------
const later = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 300));
later(() => {
  if (!calm() && $('[data-chars-pic], [data-chars-type]')) void import('./pictures').then((m) => m.mountPictures());
});
if ($('[data-kind]')) void import('../panels').then((m) => m.mountPanels());

// The page arrives as characters that let go of it. The text is there underneath from the start.
if (!calm() && document.referrer.startsWith(location.origin) && !('activation' in navigation_() && navigation_().activation?.navigationType === 'reload')) void import('./arrive').then((m) => m.arrive());
function navigation_(): { activation?: { navigationType?: string } } {
  return (window as unknown as { navigation?: { activation?: { navigationType?: string } } }).navigation ?? {};
}
