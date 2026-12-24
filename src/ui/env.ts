// What the page may do, asked in one place.
export type Theme = 'source' | 'binary';
export const THEME_KEY = 'pyxforge-site-theme';

export const theme = (): Theme => (document.documentElement.dataset.theme === 'binary' ? 'binary' : 'source');
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
/** Reduced motion: things change place without travelling. */
export const calm = (): boolean => calmQuery.matches;
export const touch = (): boolean => matchMedia('(pointer: coarse)').matches;

export function applyTheme(t: Theme): void {
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch {
    // Storage can be off; the design then lasts for this page.
  }
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = t === 'binary' ? '#07090c' : '#0f0d0b';
  document.dispatchEvent(new CustomEvent<Theme>('themechange', { detail: t }));
}

/** Tells a screen reader what just happened. */
export function say(text: string): void {
  const box = document.querySelector('[data-say]');
  if (box) box.textContent = text;
}

export const $ = <T extends Element = HTMLElement>(q: string, root: ParentNode = document): T | null => root.querySelector<T>(q);
export const $$ = <T extends Element = HTMLElement>(q: string, root: ParentNode = document): T[] => [...root.querySelectorAll<T>(q)];
