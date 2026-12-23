// A picture of the page as it is on screen, in either theme. The visible part of the document is
// copied into an SVG <foreignObject> with every style, font and image inlined, drawn as an image
// and copied to a canvas. A data: URL is used on purpose: Chrome taints canvases drawn from blob:
// images, and the site's policy does not allow them.
import type { ThemeName } from '../../lib/beds';

/** Canvases that can draw themselves for another theme register here. */
export interface Capturable extends HTMLCanvasElement {
  capture?: (theme: ThemeName) => string | null;
}

const cache = new Map<string, Promise<string>>();

function dataUrl(url: string): Promise<string> {
  let p = cache.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`${url}: ${r.status}`))))
      .then(
        (b) =>
          new Promise<string>((done, fail) => {
            const r = new FileReader();
            r.onload = () => done(r.result as string);
            r.onerror = fail;
            r.readAsDataURL(b);
          }),
      );
    cache.set(url, p);
    p.catch(() => cache.delete(url));
  }
  return p;
}

let css: Promise<string> | null = null;
/** Every rule of the page as one style sheet with its files inlined. */
function styles(): Promise<string> {
  css ??= (async () => {
    let text = '';
    const base: string[] = [];
    for (const s of document.styleSheets) {
      try {
        for (const r of s.cssRules) text += r.cssText.replace(/url\("?([^")]+)"?\)/g, (_, u) => `url("${u.startsWith('data:') ? u : new URL(u, s.href ?? location.href).href}")`) + '\n';
      } catch {
        base.push(s.href ?? '');
      }
    }
    const urls = [...new Set([...text.matchAll(/url\("((?!data:)[^"]+)"\)/g)].map((m) => m[1]))];
    for (const [u, d] of await Promise.all(urls.map(async (u) => [u, await dataUrl(u).catch(() => 'data:,')] as const))) text = text.replaceAll(`url("${u}")`, `url("${d}")`);
    return text;
  })();
  return css;
}

/** Loads what the snapshot needs, so the first break does not wait for it. */
export function warm(): void {
  void styles().catch(() => (css = null));
}

const BLOCK = /^(block|flex|grid|flow-root|list-item)$/;

/**
 * The two designs lay the page out differently, so changing between them moves everything. This
 * changes the design and scrolls so that one element stays where it is on screen.
 */
export function holding(anchor: Element, change: () => void): void {
  const was = anchor.getBoundingClientRect().top;
  change();
  const by = anchor.getBoundingClientRect().top - was;
  if (Math.abs(by) > 0.5) window.scrollBy({ top: by, behavior: 'instant' });
}

export async function snapshot(theme: ThemeName, scale: number, anchor: Element): Promise<HTMLCanvasElement> {
  const sheet = await styles();
  const root = document.documentElement;
  const live = root.dataset.theme;
  const scrolled = window.scrollY;
  // For the other design the page takes it on while it is copied, and gives it back before the
  // browser paints: nothing between here and the restore below is asynchronous.
  if (theme !== (live ?? 'surface')) holding(anchor, () => (root.dataset.theme = theme));
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const top = window.scrollY;

  // Sticky boxes are frozen where they are: measure how far each sits from its own place.
  const sticky = [...document.querySelectorAll<HTMLElement>('[data-sticky]')].filter((e) => getComputedStyle(e).position === 'sticky');
  const now = sticky.map((e) => e.getBoundingClientRect().top);
  sticky.forEach((e) => (e.style.position = 'relative'));
  const shift = new Map(sticky.map((e, i) => [e as Element, now[i] - e.getBoundingClientRect().top]));
  sticky.forEach((e) => (e.style.position = ''));

  const images: Promise<void>[] = [];
  const copy = (el: Element): Element | null => {
    if (el.tagName === 'SCRIPT' || el.tagName === 'NOSCRIPT' || el.hasAttribute('data-no-snapshot')) return null;
    if (!(el instanceof HTMLElement)) return el.cloneNode(true) as Element;
    const st = getComputedStyle(el);
    if (st.display === 'none') return null;
    const r = el.getBoundingClientRect();
    const out = (r.bottom < -80 || r.top > vh + 80) && BLOCK.test(st.display) && !shift.has(el);
    if (el instanceof HTMLCanvasElement || el instanceof HTMLImageElement) {
      const img = document.createElement('img');
      if (el.className) img.className = el.className;
      for (const p of ['position', 'left', 'top', 'object-fit', 'object-position', 'transform', 'opacity', 'z-index', 'border'] as const) img.style.setProperty(p, st.getPropertyValue(p));
      img.style.width = `${el.offsetWidth}px`;
      img.style.height = `${el.offsetHeight}px`;
      img.style.display = st.display;
      img.style.maxWidth = 'none';
      if (!out) {
        if (el instanceof HTMLCanvasElement) img.src = (el as Capturable).capture?.(theme) ?? el.toDataURL();
        else images.push(dataUrl(el.currentSrc || el.src).then((d) => void (img.src = d), () => {}));
      }
      return img;
    }
    const c = el.cloneNode(false) as HTMLElement;
    c.removeAttribute('id');
    if (shift.has(el)) {
      c.style.position = 'relative';
      c.style.top = '0';
      c.style.transform = `translateY(${shift.get(el)}px)`;
    }
    if (out) {
      c.style.boxSizing = 'border-box';
      c.style.height = `${el.offsetHeight}px`;
      c.style.minHeight = '0';
      c.style.overflow = 'hidden';
      return c;
    }
    if (el instanceof HTMLInputElement) c.setAttribute('value', el.value);
    for (const n of el.childNodes) {
      if (n.nodeType === Node.TEXT_NODE) c.append(n.cloneNode());
      else if (n.nodeType === Node.ELEMENT_NODE) {
        const k = copy(n as Element);
        if (k) c.append(k);
      }
    }
    return c;
  };

  const body = copy(document.body) as HTMLElement;
  if (live) root.dataset.theme = live;
  else delete root.dataset.theme;
  if (window.scrollY !== scrolled) window.scrollTo({ top: scrolled, behavior: 'instant' });
  await Promise.all(images);
  const html = document.createElement('html');
  for (const a of document.documentElement.attributes) html.setAttribute(a.name, a.value);
  html.dataset.theme = theme;
  html.style.cssText = `display:block;width:${vw}px;height:${vh}px;overflow:hidden`;
  body.style.cssText += `;display:block;width:${vw}px;margin:0;transform:translateY(${-top}px);transform-origin:0 0`;
  const style = document.createElement('style');
  style.textContent = `${sheet}\n*,*::before,*::after{animation:none!important;transition:none!important}`;
  html.append(style, body);
  const xml = new XMLSerializer().serializeToString(html);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}"><foreignObject x="0" y="0" width="${vw}" height="${vh}">${xml}</foreignObject></svg>`;

  const img = new Image();
  img.width = vw;
  img.height = vh;
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(vw * scale);
  canvas.height = Math.round(vh * scale);
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = getComputedStyle(document.body).backgroundColor;
  g.drawImage(img, 0, 0, canvas.width, canvas.height);
  if (/safari/i.test(navigator.userAgent) && !/chrom|android/i.test(navigator.userAgent)) {
    // WebKit reports the picture ready before the fonts and images inside it are: draw it again
    // once they have had a moment.
    for (let i = 0; i < 3; i++) {
      await new Promise((r) => setTimeout(r, 60));
      g.drawImage(img, 0, 0, canvas.width, canvas.height);
    }
  }
  g.getImageData(0, 0, 1, 1); // throws when the canvas is tainted: the caller then crossfades
  return canvas;
}
