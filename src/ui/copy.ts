// Copy buttons. The label shuffles into what happened, and back.
import { $$, calm, say } from './env';

const POOL = '0123456789abcdef<>/{}[]=+*';

/** Changes a label through other characters, each settling at its own moment. */
export function shuffle(el: HTMLElement, to: string, ms = 260): Promise<void> {
  if (calm()) {
    el.textContent = to;
    return Promise.resolve();
  }
  return new Promise((done) => {
    const from = el.textContent ?? '';
    const n = Math.max(from.length, to.length);
    const begun = performance.now();
    const at = Array.from({ length: n }, (_, i) => (i / n) * 0.55 + Math.random() * 0.45);
    const tick = (now: number) => {
      const t = Math.min(1, (now - begun) / ms);
      el.textContent = at.map((a, i) => (t >= a ? (to[i] ?? '') : t >= a - 0.4 ? POOL[Math.floor(Math.random() * POOL.length)] : (from[i] ?? ''))).join('');
      if (t < 1) return void requestAnimationFrame(tick);
      el.textContent = to;
      done();
    };
    requestAnimationFrame(tick);
  });
}

async function write(text: string): Promise<void> {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  const t = document.createElement('textarea');
  t.value = text;
  t.style.cssText = 'position:fixed;opacity:0';
  document.body.append(t);
  t.select();
  const ok = document.execCommand('copy');
  t.remove();
  if (!ok) throw new Error('copy refused');
}

export function mountCopy(): void {
  $$('[data-copy]').forEach((b) => (b.hidden = false));
  document.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest?.<HTMLElement>('[data-copy]');
    if (!b || b.dataset.state) return;
    const label = b.querySelector<HTMLElement>('[data-label]')!;
    const was = label.textContent!;
    const text = b.dataset.copy || b.closest('.code')?.querySelector('pre')?.textContent || '';
    // The button keeps its width while its words change.
    b.style.minWidth = `${b.offsetWidth}px`;
    try {
      await write(text.replace(/\n$/, ''));
      b.dataset.state = 'done';
      say('Copied.');
      await shuffle(label, 'Copied');
    } catch {
      b.dataset.state = 'failed';
      say('The browser did not allow copying. Select the text and press Ctrl+C.');
      await shuffle(label, 'Press Ctrl+C');
    }
    setTimeout(async () => {
      delete b.dataset.state;
      await shuffle(label, was);
      b.style.minWidth = '';
    }, 1600);
  });
}
