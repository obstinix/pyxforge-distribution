// A picture of the page as it is on screen. The visible part of the document is copied into an SVG
// <foreignObject> with every style, font and image inlined, drawn as an image and copied to a canvas.
// A data: URL is used on purpose: Chrome taints canvases drawn from blob: images, and the site's
// policy does not allow them.
import { theme, type Theme } from '../ui/env';

/** Canvases that can draw themselves on request register here; others are read as they are. */
interface Capturable extends HTMLCanvasElement {
  capture?: (t: Theme) => string;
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
    for (const s of document.styleSheets) {
      for (const r of s.cssRules) text += r.cssText.replace(/url\("?([^")]+)"?\)/g, (_, u) => `url("${u.startsWith('data:') ? u : new URL(u, s.href ?? location.href).href}")`) + '\n';
    }
    const urls = [...new Set([...text.matchAll(/url\("((?!data:)[^"]+)"\)/g)].map((m) => m[1]))];
    for (const [u, d] of await Promise.all(urls.map(async (u) => [u, await dataUrl(u).catch(() => 'data:,')] as const))) text = text.replaceAll(`url("${u}")`, `url("${d}")`);
    return text;
  })();
  return css;
}

/** Loads what the picture needs, so the break does not wait for it. */
export function warm(): void {
  void styles().catch(() => (css = null));
}

const BLOCK = /^(block|flex|grid|flow-root|list-item)$/;

export async function snapshot(scale: number): Promise<HTMLCanvasElement> {
  const sheet = await styles();
  const vw = document.documentElement.clientWidth;
  const vh = innerHeight;
  const top = scrollY;
  const now = theme();

  // Sticky boxes are frozen where they are: measure how far each sits from its own place.
  const sticky = [...document.querySelectorAll<HTMLElement>('[data-sticky]')].filter((e) => getComputedStyle(e).position === 'sticky');
  const at = sticky.map((e) => e.getBoundingClientRect().top);
  sticky.forEach((e) => (e.style.position = 'relative'));
  const shift = new Map(sticky.map((e, i) => [e as Element, at[i] - e.getBoundingClientRect().top]));
  sticky.forEach((e) => (e.style.position = ''));

  const images: Promise<void>[] = [];
  const copy = (el: Element): Element | null => {
    if (el.tagName === 'SCRIPT' || el.tagName === 'NOSCRIPT' || el.hasAttribute('data-no-snapshot')) return null;
    if (!(el instanceof HTMLElement)) return el.cloneNode(true) as Element;
    const st = getComputedStyle(el);
    if (st.display === 'none') return null;
    const r = el.getBoundingClientRect();
    const out = (r.bottom < -80 || r.top > vh + 80) && BLOCK.test(st.display) && !shift.has(el) && st.position !== 'fixed';
    if (el instanceof HTMLCanvasElement || el instanceof HTMLImageElement) {
      const img = document.createElement('img');
      if (el.className) img.className = el.className;
      for (const p of ['position', 'left', 'top', 'object-fit', 'object-position', 'transform', 'opacity', 'z-index', 'border'] as const) img.style.setProperty(p, st.getPropertyValue(p));
      img.style.cssText += `;width:${el.offsetWidth}px;height:${el.offsetHeight}px;display:${st.display};max-width:none`;
      if (!out) {
        if (el instanceof HTMLCanvasElement) img.src = (el as Capturable).capture?.(now) ?? el.toDataURL();
        else images.push(dataUrl(el.currentSrc || el.src).then((d) => void (img.src = d), () => {}));
      }
      return img;
    }
    const c = el.cloneNode(false) as HTMLElement;
    c.removeAttribute('id');
    if (shift.has(el)) c.style.cssText += `;position:relative;top:0;transform:translateY(${shift.get(el)}px)`;
    // The copy's body is moved by the scroll, and a fixed box would move with it.
    if (st.position === 'fixed') c.style.cssText += `;position:absolute;left:${r.left}px;top:${r.top + top}px;width:${r.width}px;height:${r.height}px;right:auto;bottom:auto`;
    if (out) {
      c.style.cssText += `;box-sizing:border-box;height:${el.offsetHeight}px;min-height:0;overflow:hidden`;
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
    if (el.scrollTop && c.firstElementChild instanceof HTMLElement) c.firstElementChild.style.marginTop = `${-el.scrollTop}px`;
    return c;
  };
  const body = copy(document.body) as HTMLElement;
  await Promise.all(images);

  const html = document.createElement('html');
  for (const a of document.documentElement.attributes) html.setAttribute(a.name, a.value);
  html.style.cssText = `display:block;width:${vw}px;height:${vh}px;overflow:hidden`;
  body.style.cssText += `;display:block;position:relative;width:${vw}px;margin:0;transform:translateY(${-top}px);transform-origin:0 0`;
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
  g.drawImage(img, 0, 0, canvas.width, canvas.height);
  if (/safari/i.test(navigator.userAgent) && !/chrom|android/i.test(navigator.userAgent)) {
    // WebKit reports the picture ready before the fonts and images inside it are: draw it again
    // once they have had a moment.
    for (let i = 0; i < 3; i++) {
      await new Promise((r) => setTimeout(r, 60));
      g.drawImage(img, 0, 0, canvas.width, canvas.height);
    }
  }
  g.getImageData(0, 0, 1, 1); // throws when the canvas is tainted: the caller then changes plainly
  return canvas;
}
