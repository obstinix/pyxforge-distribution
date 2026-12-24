// What the page may do, asked in one place.
const calmQuery = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
/** Reduced motion: things change place without travelling. */
export const calm = (): boolean => !!calmQuery?.matches;

/** Tells a screen reader what just happened. */
export function say(text: string): void {
  const box = document.querySelector('[data-say]');
  if (box) box.textContent = text;
}

export const $ = <T extends Element = HTMLElement>(q: string, root: ParentNode = document): T | null => root.querySelector<T>(q);
export const $$ = <T extends Element = HTMLElement>(q: string, root: ParentNode = document): T[] => [...root.querySelectorAll<T>(q)];
/** Where the site begins, for addresses made in the browser. */
export const base = (): string => $<HTMLAnchorElement>('.brand')!.getAttribute('href')!.replace(/\/$/, '');

/** Lets the browser do what is waiting, such as a click or a picture, before heavy work goes on. */
export const breath = (): Promise<void> => new Promise((done) => setTimeout(done));
