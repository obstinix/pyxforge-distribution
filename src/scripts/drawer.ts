// Menu: a link to the site index that becomes a button for the drawer.
export function initDrawer(): void {
  const link = document.querySelector<HTMLAnchorElement>('[data-menu]');
  const drawer = document.querySelector<HTMLElement>('[data-drawer]');
  if (!link || !drawer) return;
  const button = document.createElement('button');
  button.type = 'button';
  for (const a of link.attributes) if (a.name !== 'href') button.setAttribute(a.name, a.value);
  button.innerHTML = link.innerHTML;
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', drawer.id);
  const label = button.querySelector<HTMLElement>('[data-label]')!;
  link.replaceWith(button);

  const set = (open: boolean, back = false) => {
    drawer.hidden = !open;
    drawer.classList.toggle('open', open);
    button.setAttribute('aria-expanded', String(open));
    label.textContent = open ? 'Close' : 'Menu';
    if (!open && back) button.focus();
  };
  button.addEventListener('click', () => set(drawer.hidden, true));
  const bar = drawer.closest('header')!;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !drawer.hidden) set(false, true);
  });
  document.addEventListener('pointerdown', (e) => {
    if (!drawer.hidden && !bar.contains(e.target as Node)) set(false);
  });
  bar.addEventListener('focusout', (e) => {
    if (!drawer.hidden && e.relatedTarget && !bar.contains(e.relatedTarget as Node)) set(false);
  });
}
