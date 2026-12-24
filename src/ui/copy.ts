// Copy buttons. The label says what happened, and goes back.
import { $$, say } from './env';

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
      label.textContent = 'Copied';
    } catch {
      b.dataset.state = 'failed';
      say('The browser did not allow copying. Select the text and press Ctrl+C.');
      label.textContent = 'Press Ctrl+C';
    }
    setTimeout(() => {
      delete b.dataset.state;
      label.textContent = was;
      b.style.minWidth = '';
    }, 1600);
  });
}
