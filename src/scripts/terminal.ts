// Plays a terminal transcript that is already in the page: commands are typed, output lines
// appear after them. Without JavaScript, or with reduced motion, the full transcript is simply
// shown. It starts when scrolled into view and can be replayed.
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function play(root: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const lines = [...root.querySelectorAll<HTMLElement>('[data-line]')];
  const texts = lines.map((l) => l.querySelector<HTMLElement>('.typed'));
  const full = texts.map((t) => t?.textContent ?? '');
  const replay = root.querySelector<HTMLButtonElement>('[data-replay]');
  let running = false;

  const reset = () => {
    lines.forEach((l, i) => {
      l.hidden = true;
      const t = texts[i];
      if (t) t.textContent = '';
    });
  };

  const run = async () => {
    if (running) return;
    running = true;
    if (replay) replay.disabled = true;
    root.setAttribute('aria-busy', 'true');
    reset();
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const t = texts[i];
      l.hidden = false;
      if (t) {
        l.classList.add('typing');
        for (const ch of full[i]) {
          t.textContent += ch;
          await sleep(ch === ' ' ? 45 : 22 + Math.random() * 40);
        }
        l.classList.remove('typing');
        await sleep(380);
      } else {
        await sleep(Number(l.dataset.delay ?? 90));
      }
    }
    root.removeAttribute('aria-busy');
    if (replay) replay.disabled = false;
    running = false;
  };

  replay?.addEventListener('click', run);
  reset();
  const io = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting) {
        io.disconnect();
        run();
      }
    },
    { threshold: 0.4 },
  );
  io.observe(root);
}
