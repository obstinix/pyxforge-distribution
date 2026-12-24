// What controls do while something happens to them. The control itself stays as it is; a canvas is laid
// into it for that long and removed afterwards.
//   line    characters shuffle along its foot, outwards from the pointer, until they are a line; a
//           control that is busy keeps them moving
//   flip    (the switch between designs) bits flip across it
// The download says what it leads to: its second line becomes the SHA-256 of the file, passing by.
import { $$, calm, theme } from './env';

const CW = 7;
const FACE = { source: 'PF Source', binary: 'PF Binary' };
const LETTERS = '01<>/{}[]=+-*:;#&|';
const some = (n: number) => LETTERS[Math.abs(n) % LETTERS.length];
/** The same for the same number, without a pattern. */
const chance = (n: number) => Math.abs(Math.sin(n * 127.1) * 43758.5) % 1;

class Surface {
  private canvas = document.createElement('canvas');
  private g = this.canvas.getContext('2d')!;
  private raf = 0;
  private near = false;
  private from = 0;
  private begun = 0;
  private left = 0;
  private w = 0;
  private h = 0;
  private lit = '';
  private quiet = '';

  constructor(private el: HTMLElement, private kind: 'line' | 'flip') {
    this.canvas.className = 'fx';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.dataset.noSnapshot = '';
    el.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && this.start(e.clientX - el.getBoundingClientRect().left));
    el.addEventListener('pointerleave', () => this.stop());
    el.addEventListener('focus', () => el.matches(':focus-visible') && this.start(0));
    el.addEventListener('blur', () => this.stop());
    new MutationObserver(() => el.getAttribute('aria-busy') === 'true' && this.start(0)).observe(el, { attributeFilter: ['aria-busy'] });
  }

  private start(x: number): void {
    if (calm() || (this.el as HTMLButtonElement).disabled) return;
    this.near = true;
    this.from = x;
    this.begun = performance.now();
    if (!this.canvas.isConnected) {
      const root = getComputedStyle(document.documentElement);
      const main = this.el.classList.contains('btn-main');
      this.lit = main ? getComputedStyle(this.el).color : root.getPropertyValue('--accent').trim();
      this.quiet = main ? this.lit : root.getPropertyValue('--faint').trim();
      this.w = this.el.clientWidth;
      this.h = this.el.clientHeight;
      const k = Math.min(2, devicePixelRatio || 1);
      this.canvas.width = this.w * k;
      this.canvas.height = this.h * k;
      this.g.setTransform(k, 0, 0, k, 0, 0);
      this.el.prepend(this.canvas);
    }
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  }
  private stop(): void {
    this.near = false;
    this.left = performance.now();
  }

  private tick = (now: number): void => {
    this.raf = 0;
    const { g, w, h } = this;
    const busy = this.el.getAttribute('aria-busy') === 'true';
    const out = this.near || busy ? 0 : (now - this.left) / 220;
    if (out >= 1) return this.canvas.remove();
    const step = Math.floor(now / 55);
    g.clearRect(0, 0, w, h);
    g.font = `600 10px "${FACE[theme()]}", monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const cols = Math.round(w / CW);
    const cw = w / cols;
    if (this.kind === 'line') {
      for (let i = 0; i < cols; i++) {
        const x = (i + 0.5) * cw;
        // When the change gets here, and how long this character takes to become part of the line.
        const t = (now - this.begun - Math.abs(x - this.from) * 1.1) / (160 + chance(i) * 240);
        if (t < 0) continue;
        g.globalAlpha = 1 - out;
        g.fillStyle = t >= 1 && !busy ? this.lit : this.quiet;
        if (t >= 1 && !busy) g.fillRect(i * cw, h - 2, cw + 0.5, 2);
        else g.fillText(some(step + Math.floor(chance(i) * 31)), x, h - 2);
      }
    } else {
      g.fillStyle = this.lit;
      for (let i = 0; i < cols; i++) {
        const t = (now - this.begun - Math.abs((i + 0.5) * cw - this.from) * 2) / 420;
        if (t < 0 || t > 1) continue;
        g.globalAlpha = Math.sin(t * Math.PI) * (1 - out);
        g.fillText((step + i * 7) % 3 ? '1' : '0', (i + 0.5) * cw, h - 4);
      }
    }
    g.globalAlpha = 1;
    if (busy || out > 0 || now - this.begun < 420 + w * 1.1) this.raf = requestAnimationFrame(this.tick);
    else this.hold();
  };
  /** The line stands still: it is looked at again when the pointer leaves. */
  private hold(): void {
    const wait = () => (this.near ? setTimeout(wait, 80) : (this.raf ||= requestAnimationFrame(this.tick)));
    wait();
  }
}

/** The second line of the download, while it is pointed at: the checksum of the file. */
function checksum(el: HTMLElement): void {
  const meta = el.querySelector<HTMLElement>('.get-meta');
  const sum = el.dataset.sha;
  if (!meta || !sum) return;
  let line: HTMLElement | null = null;
  const show = () => {
    if (line) return;
    meta.style.width = `${meta.offsetWidth}px`;
    line = document.createElement('span');
    line.className = 'get-sum';
    line.setAttribute('aria-hidden', 'true');
    const text = `SHA-256 ${sum}    `;
    line.textContent = calm() ? text : text + text;
    meta.append(line);
    meta.classList.add('is-sum');
    if (!calm()) line.animate([{ transform: 'none' }, { transform: 'translateX(-50%)' }], { duration: text.length * 165, delay: 700, iterations: Infinity });
  };
  const hide = () => {
    line?.remove();
    line = null;
    meta.classList.remove('is-sum');
    meta.style.width = '';
  };
  el.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && show());
  el.addEventListener('pointerleave', hide);
  el.addEventListener('focus', () => el.matches(':focus-visible') && show());
  el.addEventListener('blur', hide);
}

export function mountSurfaces(root: ParentNode = document): void {
  for (const el of $$('.btn, .tab, [role="tab"], .design button', root)) {
    if (el.dataset.fx) continue;
    el.dataset.fx = el.closest('.design') ? 'flip' : 'line';
    new Surface(el, el.dataset.fx as 'line' | 'flip');
    if (el.dataset.sha) checksum(el);
  }
}
