// The site's two designs. The choice is kept in localStorage and applied before first paint by a
// small inline script in the page head (components/Head.astro).
import type { ThemeName } from '../lib/beds';

export const THEME_KEY = 'pyxforge-site-theme';
export const themeNow = (): ThemeName => (document.documentElement.dataset.theme === 'bedrock' ? 'bedrock' : 'surface');
export const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function applyTheme(theme: ThemeName): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // storage can be off; the theme then lasts for this page
  }
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => (m.content = getComputedStyle(document.documentElement).getPropertyValue('--ground').trim()));
  document.dispatchEvent(new CustomEvent<ThemeName>('themechange', { detail: theme }));
}

/** The plain switch: a crossfade, or an instant change where that is not available. */
export async function fadeTo(theme: ThemeName): Promise<void> {
  if (!document.startViewTransition) return applyTheme(theme);
  document.documentElement.classList.add('is-fading');
  const t = document.startViewTransition(() => applyTheme(theme));
  await t.finished.catch(() => {});
  document.documentElement.classList.remove('is-fading');
}
