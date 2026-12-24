// What the page may do, asked in one place.
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
/** Reduced motion: things change place without travelling. */
export const calm = (): boolean => calmQuery.matches;

/** Tells a screen reader what just happened. */
export function say(text: string): void {
  const box = document.querySelector('[data-say]');
  if (box) box.textContent = text;
}

export const $ = <T extends Element = HTMLElement>(q: string, root: ParentNode = document): T | null => root.querySelector<T>(q);
export const $$ = <T extends Element = HTMLElement>(q: string, root: ParentNode = document): T[] => [...root.querySelectorAll<T>(q)];
/** Where the site begins, for addresses made in the browser. */
export const base = (): string => $<HTMLAnchorElement>('.brand')!.getAttribute('href')!.replace(/\/$/, '');
