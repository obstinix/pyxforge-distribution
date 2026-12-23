// Every internal link and file address goes through here. The site is served from the root today;
// to serve it under a sub-path, set `base` in astro.config.mjs and nothing else.
const BASE = (import.meta.env?.BASE_URL ?? '/').replace(/\/$/, '');

/** '/download' → the address of that page or public file on this site. */
export const to = (path: string): string => (path === '/' ? BASE || '/' : `${BASE}/${path.replace(/^\//, '')}`);
