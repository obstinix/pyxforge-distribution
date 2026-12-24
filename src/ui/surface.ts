// What controls do while they are pointed at. The line under a control starts where the pointer comes in;
// the rest is CSS (controls.css). The download says what it leads to: the SHA-256 of the file passes by.
import { $$, calm } from './env';

/** The checksum of the file, along the foot of the download while it is pointed at. */
function checksum(el: HTMLElement): void {
  const band = document.createElement('span');
  band.className = 'get-band is-on';
  band.setAttribute('aria-hidden', 'true');
  const line = document.createElement('span');
  line.className = 'get-sum';
  const text = `SHA-256  ${el.dataset.sha}      `;
  line.textContent = calm() ? text : text + text;
  band.append(line);
  let run: Animation | null = null;
  const show = () => {
    el.append(band);
    if (!calm()) run ??= line.animate([{ transform: 'none' }, { transform: 'translateX(-50%)' }], { duration: text.length * 150, delay: 500, iterations: Infinity });
  };
  const hide = () => {
    run?.cancel();
    run = null;
    band.remove();
  };
  el.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && show());
  el.addEventListener('pointerleave', hide);
  el.addEventListener('focus', () => el.matches(':focus-visible') && show());
  el.addEventListener('blur', hide);
}

export function mountSurfaces(): void {
  document.addEventListener('pointerover', (e) => {
    const el = (e.target as HTMLElement).closest?.<HTMLElement>('.btn, .tab, [role="tab"], .design button');
    if (!el || el.contains(e.relatedTarget as Node | null)) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--from', `${Math.round(e.clientX - r.left)}px`);
  });
  $$('[data-sha].btn-get').forEach(checksum);
}
