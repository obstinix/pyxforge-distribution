// Behaviour every page shares: the small-screen menu, reveal on scroll, copy buttons and the
// lazy hero scene. Everything here is an enhancement: each page reads and works without it.

// ---- menu ---------------------------------------------------------------------------------
const btn = document.querySelector<HTMLButtonElement>('[data-menu-btn]');
const menu = document.querySelector<HTMLElement>('[data-menu]');
if (btn && menu) {
  const set = (open: boolean) => {
    btn.setAttribute('aria-expanded', String(open));
    menu.hidden = !open;
    document.documentElement.style.overflow = open ? 'hidden' : '';
  };
  btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      set(false);
      btn.focus();
    }
  });
  matchMedia('(min-width: 1101px)').addEventListener('change', (e) => e.matches && set(false));
}

// ---- reveal on scroll ------------------------------------------------------------------------
const revealables = document.querySelectorAll<HTMLElement>('[data-reveal]');
if ('IntersectionObserver' in window && revealables.length) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );
  revealables.forEach((el) => io.observe(el));
} else {
  revealables.forEach((el) => el.classList.add('is-in'));
}

// ---- copy buttons --------------------------------------------------------------------------
document.addEventListener('click', async (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-copy]');
  if (!b) return;
  const src = b.dataset.copy ? document.getElementById(b.dataset.copy) : b.parentElement?.querySelector('pre, code');
  const text = (b.dataset.copyText ?? src?.textContent ?? '').trim();
  if (!text) return;
  const label = b.querySelector('[data-copy-label]') ?? b;
  const before = label.textContent;
  try {
    await navigator.clipboard.writeText(text);
    label.textContent = 'Copied';
    b.dataset.done = '';
  } catch {
    // Clipboard refused (an insecure context, or a denied permission): select the text instead.
    if (src) {
      const r = document.createRange();
      r.selectNodeContents(src);
      getSelection()?.removeAllRanges();
      getSelection()?.addRange(r);
    }
    label.textContent = 'Selected';
  }
  setTimeout(() => {
    label.textContent = before;
    delete b.dataset.done;
  }, 1800);
});

// ---- the hero scene, only where it can run well ------------------------------------------------
const stage = document.querySelector<HTMLElement>('[data-forge-stage]');
if (stage) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 720px)').matches;
  const weak = ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) < 4 || (navigator.hardwareConcurrency ?? 8) < 4;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (!reduce && !small && !weak && !saveData) {
    const start = () => import('./forge-scene').then((m) => m.mount(stage)).catch(() => {});
    if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1500 });
    else setTimeout(start, 400);
  }
}

// ---- the terminal demo ----------------------------------------------------------------------
const term = document.querySelector<HTMLElement>('[data-term]');
if (term) import('./terminal').then((m) => m.play(term));
