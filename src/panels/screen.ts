// The text screen of the small machine as pixels, in the font of the video BIOS that QEMU ships and the
// sixteen colours of a VGA. No DOM in here: the page draws with it (src/desk/view.ts), and the site is built
// with a picture of it (src/lib/desk.ts).
import { ROWS, VIDEO } from './emu86';
import { VGA_FONT } from './vgafont';

export const COLOURS = ['000000', '0000aa', '00aa00', '00aaaa', 'aa0000', 'aa00aa', 'aa5500', 'aaaaaa', '555555', '5555ff', '55ff55', '55ffff', 'ff5555', 'ff55ff', 'ffff55', 'ffffff'].map((c) => [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)) as [number, number, number]);
const FONT = Uint8Array.from(atob(VGA_FONT), (c) => c.charCodeAt(0));
/** The size of a character. */
export const [WIDE, HIGH] = [8, 16];

/** The colours, by their numbers, of one character: 8 by 16. The cursor is a line at its foot. */
export function character(code: number, colours: number, cursor: boolean): Uint8Array {
  const out = new Uint8Array(WIDE * HIGH);
  const [ink, paper] = [colours & 15, (colours >> 4) & 7];
  for (let y = 0; y < HIGH; y++) {
    const row = cursor && (y === 13 || y === 14) ? 255 : FONT[code * HIGH + y];
    for (let x = 0; x < WIDE; x++) out[y * WIDE + x] = row & (128 >> x) ? ink : paper;
  }
  return out;
}

/** Where the cursor is, as the number of its cell; -1 when a program has hidden it. */
export const cursor = (m: Uint8Array): number => (m[0x461] & 0x20 ? -1 : m[0x451] * m[0x44a] + m[0x450]);

/** The whole screen: a colour's number for each pixel. */
export function pixels(m: Uint8Array): { width: number; height: number; data: Uint8Array } {
  const cols = m[0x44a];
  const [width, height] = [cols * WIDE, ROWS * HIGH];
  const data = new Uint8Array(width * height);
  const at = cursor(m);
  for (let i = 0; i < cols * ROWS; i++) {
    const c = character(m[VIDEO + i * 2], m[VIDEO + i * 2 + 1], i === at);
    const from = Math.floor(i / cols) * HIGH * width + (i % cols) * WIDE;
    for (let y = 0; y < HIGH; y++) data.set(c.subarray(y * WIDE, (y + 1) * WIDE), from + y * width);
  }
  return { width, height, data };
}
