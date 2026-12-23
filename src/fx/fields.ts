// Which character drawing belongs to which canvas (data-ascii).
import { ascii, bedsSampler, noise, wordSampler, type Sampler } from './ascii';
import { themeNow } from './theme';

export async function start(canvas: HTMLCanvasElement): Promise<void> {
  const small = innerWidth < 700;
  const kind = canvas.dataset.ascii;
  if (kind === 'hero') {
    const lines = [...document.querySelectorAll<HTMLElement>('[data-band]')];
    // Bands follow the height of the words that stand on them.
    let bands: number[] = [];
    let edge = 0.5;
    const measure = () => {
      const box = canvas.getBoundingClientRect();
      bands = lines.map((l) => (l.getBoundingClientRect().bottom - box.top) / box.height);
      edge = parseFloat(getComputedStyle(canvas).getPropertyValue('--edge')) || 0.55;
    };
    measure();
    new ResizeObserver(measure).observe(canvas);
    const field = await ascii(canvas, { cell: small ? [8, 12] : [10, 15], sampler: bedsSampler(() => bands, () => edge), drift: 0.5 });
    canvas.addEventListener('bands', () => {
      measure();
      field.redraw();
    });
  } else if (kind === 'slab') {
    const flat: Sampler = (u, v, x, y, out) => {
      const at = v * 4 + (noise(u * 4, 2) - 0.5) * 0.9 + (u > 0.63 ? 0.45 : 0) + (noise(x * 0.5, y * 0.6) - 0.5) * 0.42;
      out.bed = Math.max(0, Math.min(3, Math.floor(at)));
      out.tone = 0.95;
    };
    await ascii(canvas, { cell: small ? [9, 14] : [12, 18], sampler: flat, drift: 0.25 });
  } else if (kind === 'core') {
    // The file's fingerprint as a drill core: one column for each hexadecimal digit of its
    // SHA-256. The digit sets how far the beds of that column are pushed up or down.
    const hash = canvas.dataset.hash || '0'.repeat(64);
    const digits = [...hash].map((c) => parseInt(c, 16) / 15);
    const core: Sampler = (u, v, x, y, out) => {
      const i = Math.min(63, Math.floor(u * 64));
      const at = v * 5.2 - 0.35 + (digits[i] - 0.5) * 1.9 + (digits[(i * 7 + 3) % 64] - 0.5) * 0.5;
      out.bed = Math.max(0, Math.min(3, Math.floor(at)));
      out.tone = at < 0 ? 0.36 + (noise(x * 0.7, y * 0.9) - 0.6) * 0.8 + at * 0.6 : 0.95;
    };
    await ascii(canvas, { cell: small ? [6, 10] : [10, 15], sampler: core, drift: 0.2 });
  } else if (kind === 'strip') {
    // A bed profile across the page, weathered at the top.
    const seed = Number(canvas.dataset.seed ?? 0) * 3.7;
    const strip: Sampler = (u, v, x, y, out) => {
      const at = v * 4.6 - 0.6 + Math.sin(u * 7 + 1 + seed) * 0.35 + (noise(u * 9, 4 + seed) - 0.5) * 0.8 + (u > 0.58 - (seed % 0.4) ? -0.7 : 0);
      out.bed = Math.max(0, Math.min(3, Math.floor(at)));
      out.tone = at < 0 ? 0.4 + at * 0.9 + (noise(x * 0.8, y) - 0.5) * 0.4 : 0.95;
    };
    await ascii(canvas, { cell: small ? [8, 12] : [10, 15], sampler: strip, drift: 0.4 });
  } else if (kind === 'word') {
    await Promise.all([document.fonts.load('900 80px Anybody'), document.fonts.load('80px Jaro')]);
    const cell: [number, number] = small ? [5, 7] : [8, 11];
    const size = (): [number, number] => [canvas.clientWidth, canvas.clientHeight];
    // On a phone the name takes two lines, or its letters would be too small to draw in characters.
    const text = (small && canvas.dataset.wordSmall?.replace(' ', '\n')) || (canvas.dataset.word ?? '');
    const make = { surface: wordSampler(text, 'Anybody', 900, 'expanded', cell, size), bedrock: wordSampler(text, 'Jaro', 400, 'normal', cell, size) };
    await ascii(canvas, { cell, sampler: (...a) => make[themeNow()](...a), drift: 0.4 });
  }
}
