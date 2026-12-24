// The search control at the top right types a few real searches by itself, one every few seconds, to show what
// can be asked. It stops for good as soon as somebody points at it, and waits while there is something to read.
import { $, calm } from './env';
import { ASKED } from './search';

export function mountHint(): void {
  const button = $('[data-find]');
  const text = button && $('[data-ask]', button);
  if (!button || !text || calm()) return;
  const root = document.documentElement;
  const bar = $('[data-bar]')!;
  let over = false;
  const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
  const free = () => !over && !document.hidden && !calm() && !root.classList.contains('is-pulled') && !bar.classList.contains('is-past');
  /** Waits, unless something comes up. */
  const rest = async (ms: number) => {
    for (let t = 0; t < ms && free(); t += 120) await wait(120);
  };
  const show = (typed: string) => {
    text.textContent = typed;
    button.classList.toggle('is-asking', !!typed);
  };
  /** Those that have a place between the drawer's tab and the edge of the window. */
  const fitting = () => {
    const pen = document.createElement('canvas').getContext('2d')!;
    const s = getComputedStyle(button);
    pen.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const place = button.getBoundingClientRect().left - $('[data-drawer-tab]')!.getBoundingClientRect().right - 12;
    return ASKED.filter((q) => pen.measureText(` ${q}`).width < place);
  };
  const stop = () => {
    over = true;
    show('');
  };
  for (const kind of ['pointerenter', 'focus', 'click']) button.addEventListener(kind, stop, { once: true });
  addEventListener('keydown', (e) => (e.key === '/' || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) && stop());
  void (async () => {
    await wait(2600);
    for (let i = 0; !over; i++) {
      while (!over && !free()) await wait(600);
      const all = fitting();
      const q = all[i % Math.max(1, all.length)] ?? '';
      for (let k = 1; k <= q.length && free(); k++) {
        show(` ${q.slice(0, k)}`);
        await wait(65 + Math.random() * 75);
      }
      await rest(2100);
      for (let k = q.length - 1; k > 0 && free(); k--) {
        show(` ${q.slice(0, k)}`);
        await wait(32);
      }
      show('');
      await rest(2600);
      if (!q) await wait(2000);
    }
  })();
}
