// Behaviour every page shares: the small-screen menu, copy buttons, and the hero scene and
// terminal where a page has them. Everything here is an enhancement; every page reads and works
// without it.

// ---- menu ---------------------------------------------------------------------------------
const btn = document.querySelector<HTMLButtonElement>('[data-menu-btn]');
const menu = document.querySelector<HTMLElement>('[data-menu]');
if (btn && menu) {
  const set = (open: boolean) => {
    btn.setAttribute('aria-expanded', String(open));
    menu.hidden = !open;
    document.documentElement.style.overflow = open ? 'hidden' : '';
    if (open) menu.querySelector<HTMLElement>('a')?.focus();
  };
  btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      set(false);
      btn.focus();
    }
  });
  matchMedia('(min-width: 1081px)').addEventListener('change', (e) => e.matches && set(false));
}

// ---- the status bar's API light: a real request to this site's health endpoint -------------------
const health = document.querySelector<HTMLElement>('[data-health]');
if (health) {
  const text = health.querySelector<HTMLElement>('[data-health-text]')!;
  fetch('/api/v1/health', { headers: { Accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d: { status: string; source: string }) => {
      health.dataset.state = d.status === 'ok' ? 'ok' : 'degraded';
      text.textContent = d.status === 'ok' ? 'API ok' : `API ${d.source}`;
    })
    .catch(() => {
      // A static host with no Worker has no API; say so rather than pretend.
      health.dataset.state = 'down';
      text.textContent = 'API offline';
    });
}

// ---- copy buttons --------------------------------------------------------------------------
document.addEventListener('click', async (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-copy]');
  if (!b) return;
  const src = b.dataset.copy ? document.getElementById(b.dataset.copy) : null;
  // Prompts (PS>, $) are shown, never copied.
  const clone = src?.cloneNode(true) as HTMLElement | undefined;
  clone?.querySelectorAll('.prompt').forEach((p) => p.remove());
  const text = (b.dataset.copyText ?? clone?.textContent ?? '').trim();
  if (!text) return;
  const label = b.querySelector<HTMLElement>('[data-copy-label]');
  const before = label?.textContent ?? '';
  try {
    await navigator.clipboard.writeText(text);
    if (label) label.textContent = 'Copied';
    b.dataset.done = '';
  } catch {
    // The clipboard refused (an insecure context, or a denied permission): select the text.
    if (src) {
      const r = document.createRange();
      r.selectNodeContents(src);
      getSelection()?.removeAllRanges();
      getSelection()?.addRange(r);
    }
    if (label) label.textContent = 'Selected';
  }
  setTimeout(() => {
    if (label) label.textContent = before;
    delete b.dataset.done;
  }, 1800);
});

// ---- the hero scene, only where it can run well ------------------------------------------------
const stage = document.querySelector<HTMLElement>('[data-forge]');
if (stage) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const weak = ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) < 4 || (navigator.hardwareConcurrency ?? 8) < 4;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  import('./forge-steps').then((m) => m.steps(stage, { animate: !reduce }));
  if (!weak && !saveData) {
    const start = () => import('./forge-scene').then((m) => m.mount(stage, { animate: !reduce })).catch(() => {});
    if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1200 });
    else setTimeout(start, 300);
  }
}

// ---- Windows-only details -------------------------------------------------------------------
// A size that belongs to the Windows installer is shown only to visitors on Windows.
if (!/Windows/i.test(navigator.userAgent)) document.querySelectorAll<HTMLElement>('[data-win-only]').forEach((e) => (e.hidden = true));
