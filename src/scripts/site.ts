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

// ---- flags in inline code stay whole -------------------------------------------------------
// Browsers may break a line after a hyphen, so `--channel beta` could end a line with a lone "--".
// Each token that starts with a hyphen goes into a no-wrap span; the text, and what is copied, is
// unchanged, and without this script the code simply wraps as before.
for (const code of document.querySelectorAll<HTMLElement>(':not(pre) > code')) {
  for (const node of [...code.childNodes]) {
    if (node.nodeType !== Node.TEXT_NODE || !/(^|\s)-/.test(node.textContent ?? '')) continue;
    const frag = document.createDocumentFragment();
    for (const part of node.textContent!.split(/(\s+)/)) {
      if (/^-\S/.test(part)) {
        const nw = document.createElement('span');
        nw.className = 'nw';
        nw.textContent = part;
        frag.append(nw);
      } else if (part) frag.append(part);
    }
    node.replaceWith(frag);
  }
}

// ---- Windows-only details -------------------------------------------------------------------
// A size that belongs to the Windows installer is shown only to visitors on Windows.
if (!/Windows/i.test(navigator.userAgent)) document.querySelectorAll<HTMLElement>('[data-win-only]').forEach((e) => (e.hidden = true));

// ---- motion: split-flap boards, text roll, magnetic buttons, lede fade, pixel resolve ------------
import './fx';

// ---- the screen-break: the B key, the hammer and the debug breakpoint change the theme ---------
import { mountFracture } from './fracture';
mountFracture();
