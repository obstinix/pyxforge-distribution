// The forge plate's steps: a tab list (arrow keys, Home, End) that sets the plate's state and
// tells the scene. With motion allowed it plays through the loop once the plate is in view,
// and stops for good the moment the visitor chooses a step.
export type Step = 'edit' | 'build' | 'boot' | 'debug';
const ORDER: Step[] = ['edit', 'build', 'boot', 'debug'];
const DWELL: Record<Step, number> = { edit: 3800, build: 4200, boot: 4200, debug: 5200 };
const ANNO: Record<Step, string> = { edit: 'boot.asm · 47 lines', build: 'build/boot.bin · 512 B', boot: '0x1FE: 55 AA', debug: '0x7C00: FA  cli' };

export function steps(root: HTMLElement, { animate }: { animate: boolean }) {
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role=tab]')];
  const copies = [...root.querySelectorAll<HTMLElement>('[data-copy-step]')];
  const anno = root.querySelector<HTMLElement>('[data-anno]');
  const panel = root.querySelector<HTMLElement>('[data-panel]');
  const playBtn = root.querySelector<HTMLButtonElement>('[data-play]');
  const playLabel = root.querySelector<HTMLElement>('[data-play-label]');
  // The panel is announced only for steps the visitor chose, never while the loop plays.
  const announce = (on: boolean) => panel?.setAttribute('aria-live', on ? 'polite' : 'off');
  const showPlaying = (on: boolean) => {
    playBtn?.setAttribute('aria-pressed', String(!on));
    if (playLabel) playLabel.textContent = on ? 'Pause the loop' : 'Play the loop';
  };
  let timer = 0;
  let current: Step = (root.dataset.step as Step) ?? 'boot';

  const set = (s: Step, focus = false) => {
    current = s;
    root.dataset.step = s;
    tabs.forEach((t) => {
      const on = t.dataset.step === s;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    copies.forEach((c) => (c.hidden = c.dataset.copyStep !== s));
    if (anno) anno.textContent = ANNO[s];
    root.style.setProperty('--dwell', `${DWELL[s]}ms`);
    root.dispatchEvent(new CustomEvent('forge:step', { detail: s }));
  };

  const stop = () => {
    clearTimeout(timer);
    timer = 0;
    root.classList.remove('playing');
    showPlaying(false);
    announce(true);
  };
  const next = () => {
    const s = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
    set(s);
    // Restart the progress rule's animation for the new step.
    root.classList.remove('playing');
    void root.offsetWidth;
    root.classList.add('playing');
    timer = window.setTimeout(next, DWELL[s]);
  };
  const play = (from: Step = 'edit') => {
    if (timer > 0) return;
    announce(false);
    showPlaying(true);
    set(from);
    root.classList.add('playing');
    timer = window.setTimeout(next, DWELL[from]);
  };
  // The visitor took the 3D view: the loop stops, so the state does not change under them.
  root.addEventListener('forge:engage', () => {
    if (timer) stop();
  });
  playBtn?.addEventListener('click', () => {
    if (timer > 0) stop();
    else play(ORDER[(ORDER.indexOf(current) + 1) % ORDER.length]);
  });

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => {
      stop();
      set(t.dataset.step as Step);
    });
    t.addEventListener('keydown', (e) => {
      const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
      if (to < 0 && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      stop();
      set(tabs[(to + tabs.length) % tabs.length].dataset.step as Step, true);
    });
  });

  set(current);
  if (!animate) return;
  if (playBtn) playBtn.hidden = false;
  let started = false;
  const io = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting && !started) {
        started = true;
        play();
      }
      // Off screen, the loop pauses where it is; back on screen it carries on.
      if (!e.isIntersecting && timer) {
        clearTimeout(timer);
        timer = -1;
      } else if (e.isIntersecting && timer === -1) {
        timer = window.setTimeout(next, 1200);
      }
    },
    { threshold: 0.35 },
  );
  io.observe(root);
}
