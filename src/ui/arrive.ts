// Between two pages: the new page is covered by characters for a moment, and they let go of it from the
// top left. Drawn once as a picture of text and cut away cell by cell, so it costs almost nothing.
import { theme } from './env';

export function arrive(): void {
  const c = document.createElement('canvas');
  const [w, h] = [innerWidth, innerHeight];
  c.width = w;
  c.height = h;
  c.className = 'fx-layer';
  c.setAttribute('aria-hidden', 'true');
  c.setAttribute('data-no-snapshot', '');
  const g = c.getContext('2d')!;
  const st = getComputedStyle(document.documentElement);
  const ground = st.getPropertyValue('--ground').trim();
  const bin = theme() === 'binary';
  // What it is covered with is the page itself: its own text, or that text's bytes.
  const text = (document.querySelector('main')?.textContent ?? '').replace(/\s+/g, ' ').slice(0, 4000) || 'PyxForge';
  const [cw, ch] = [22, 38];
  const top = document.querySelector<HTMLElement>('.bar')?.offsetHeight ?? 0;
  g.font = `500 ${ch * 0.62}px "${bin ? 'PF Binary' : 'PF Source'}", monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const cells: { x: number; y: number; at: number; ch: string }[] = [];
  let i = 0;
  for (let y = top; y < h; y += ch)
    for (let x = 0; x < w; x += cw, i++) {
      const s = text[i % text.length];
      cells.push({ x, y, at: ((x / w) * 0.4 + ((y - top) / h) * 0.6) * 0.55 + Math.random() * 0.3, ch: bin ? s.charCodeAt(0).toString(16)[i % 2] ?? '0' : s });
    }
  document.body.append(c);
  const begun = performance.now();
  const ink = st.getPropertyValue('--edge').trim();
  const hot = st.getPropertyValue('--accent').trim();
  const tick = (now: number) => {
    const t = (now - begun) / 420;
    g.clearRect(0, 0, w, h);
    for (const k of cells) {
      const a = (k.at + 0.15 - t) / 0.15;
      if (a <= 0) continue;
      g.globalAlpha = Math.min(1, a);
      g.fillStyle = ground;
      g.fillRect(k.x, k.y, cw + 0.5, ch + 0.5);
      g.fillStyle = a < 0.9 ? hot : ink;
      g.fillText(k.ch, k.x + cw / 2, k.y + ch / 2);
    }
    g.globalAlpha = 1;
    if (t < 1) requestAnimationFrame(tick);
    else c.remove();
  };
  tick(begun);
}
