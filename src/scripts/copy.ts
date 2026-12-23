// Copy buttons: they copy the code block they belong to, or the text in data-copy.
export function initCopy(): void {
  document.addEventListener('click', async (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-copy]');
    if (!b) return;
    const text = b.dataset.copy || b.closest('.code')?.querySelector('code')?.textContent || '';
    const label = b.querySelector<HTMLElement>('[data-label]')!;
    const was = (b.dataset.was ??= label.textContent ?? 'Copy');
    let done = 'Copied';
    try {
      await navigator.clipboard.writeText(text.trimEnd());
    } catch {
      done = 'Press Ctrl+C';
      const code = b.closest('.code, .hash')?.querySelector('code');
      if (code) getSelection()?.selectAllChildren(code);
    }
    label.textContent = done;
    label.setAttribute('role', 'status');
    setTimeout(() => (label.textContent = was), 1800);
  });
}
