// A screenshot at its full size, in a dialog that can be scrolled around in.
import { $$, theme } from './env';

export function zoom(from: HTMLElement): void {
  const img = $$<HTMLImageElement>('img', from).find((i) => i.classList.contains(`in-${theme()}`))!;
  const d = document.createElement('dialog');
  d.className = 'zoom pane';
  d.setAttribute('aria-label', img.alt);
  const bar = document.createElement('div');
  bar.className = 'pane-bar';
  const name = Object.assign(document.createElement('span'), { className: 'note', textContent: img.alt });
  const close = Object.assign(document.createElement('button'), { type: 'button', className: 'push', textContent: 'Close' });
  close.addEventListener('click', () => d.close());
  bar.append(name, close);
  const box = document.createElement('div');
  box.className = 'zoom-box';
  box.tabIndex = 0;
  const big = new Image();
  big.alt = img.alt;
  big.srcset = img.srcset;
  big.sizes = '2560px';
  big.src = img.src;
  box.append(big);
  d.append(bar, box);
  d.addEventListener('click', (e) => e.target === d && d.close());
  d.addEventListener('close', () => {
    d.remove();
    from.focus({ preventScroll: true });
  });
  document.body.append(d);
  d.showModal();
  close.focus();
}
