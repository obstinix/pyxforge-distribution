// The site's theme: its own palette ("forge", the stylesheet's defaults) or one of PyxForge's four
// house themes (src/lib/themes.ts) with the app's Crimson accent. The inline script in Base.astro
// puts a saved choice on before the first paint; this module changes it and tells the page
// (site:theme). The screen-break (fracture.ts) is the way a visitor changes it.
import { THEMES, CRIMSON, CYCLE, accentVars } from '../lib/themes';

const root = document.documentElement;
const KEY = 'pyx-theme';
// every property a theme may set, so going back to the site's own palette clears them all
const PROPS = [...new Set([...THEMES.flatMap((t) => Object.keys(t.vars)), ...Object.keys(accentVars(CRIMSON, false))])];

export const currentTheme = () => root.dataset.theme || 'forge';
export const nextTheme = () => CYCLE[(CYCLE.indexOf(currentTheme()) + 1) % CYCLE.length];

const paint = (id: string) => {
  const t = THEMES.find((x) => x.id === id);
  for (const k of PROPS) root.style.removeProperty(k);
  if (t) {
    for (const [k, v] of Object.entries(t.vars)) root.style.setProperty(k, v);
    for (const [k, v] of Object.entries(accentVars(CRIMSON, t.light))) root.style.setProperty(k, v);
  }
  root.style.colorScheme = t?.light ? 'light' : '';
  root.dataset.theme = t ? t.id : 'forge';
  root.toggleAttribute('data-light', !!t?.light);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t ? t.vars['--ink-2'] : '#0d0c0b');
  try {
    if (t) localStorage.setItem(KEY, t.id);
    else localStorage.removeItem(KEY);
  } catch {
    /* storage blocked: the choice lasts this page */
  }
  dispatchEvent(new CustomEvent('site:theme', { detail: root.dataset.theme }));
};

/** Applies a theme. `fade` cross-fades the page (reduced motion's way); the break passes `instant`. */
export function applyTheme(id: string, how: 'fade' | 'instant' = 'fade') {
  const vt = (document as Document & { startViewTransition?: (cb: () => void) => unknown }).startViewTransition;
  if (how === 'fade' && vt) vt.call(document, () => paint(id));
  else paint(id);
}
