// What controls do while they are pointed at. The line under a control starts where the pointer comes in;
// the rest is CSS (controls.css). The download says what it leads to: its second line becomes the
// SHA-256 of the file, passing by.
import { $$, calm } from './env';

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

export function mountSurfaces(): void {
  document.addEventListener('pointerover', (e) => {
    const el = (e.target as HTMLElement).closest?.<HTMLElement>('.btn, .tab, [role="tab"], .design button');
    if (!el || el.contains(e.relatedTarget as Node | null)) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--from', `${Math.round(e.clientX - r.left)}px`);
  });
  $$('[data-sha].btn-get').forEach(checksum);
}
