// Screenshots open in a dialog at full size.
export function initZoom(): void {
  const box = document.querySelector<HTMLDialogElement>('[data-zoom-box]');
  if (!box) return;
  const pic = box.querySelector<HTMLElement>('.zoom-pic')!;
  document.querySelectorAll<HTMLAnchorElement>('[data-zoom]').forEach((a) =>
    a.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      const img = new Image();
      img.src = a.href;
      img.alt = a.dataset.alt ?? '';
      pic.replaceChildren(img);
      box.querySelector('[data-zoom-text]')!.textContent = a.closest('figure')?.querySelector('figcaption')?.textContent ?? 'Screenshot of PyxForge';
      box.showModal();
    }),
  );
  box.querySelector('[data-zoom-close]')!.addEventListener('click', () => box.close());
  box.addEventListener('close', () => pic.replaceChildren());
}
