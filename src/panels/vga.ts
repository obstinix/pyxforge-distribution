// A PC's text screen, drawn as QEMU draws it: 80 columns by 25 rows in the font of the video BIOS. Where
// there is no room for 80 it is in the other text mode every PC has, with 40. What does not fit in height
// scrolls: the last rows are always there.
import { VGA_FONT } from './vgafont';

const ROWS = 25;
/** What is on the screen when the BIOS hands over, read from QEMU's memory at 0xB8000. */
export const BIOS = 'SeaBIOS (version rel-1.17.0-0-gb52ca86e094d-prebuilt.qemu.org)\n\n\niPXE (http://ipxe.org) 00:03.0 CA00 PCI2.10 PnP PMM+06FD2080+06F32080 CA00\n\n\n\nBooting from Hard Disk...\n';

/** Lays text out as teletype output: returns, line feeds, wrapping at the edge, and scrolling. */
export function layout(text: string, cols = 80): { rows: string[]; x: number } {
  const rows: string[] = [''];
  let x = 0;
  for (const ch of text) {
    if (ch === '\r') x = 0;
    else if (ch === '\n') rows.push(''), (x = 0);
    else if (ch === '\b') x = Math.max(0, x - 1);
    else if (ch !== '\x07') {
      if (x === cols) rows.push(''), (x = 0);
      const row = rows.at(-1)!.padEnd(x);
      rows[rows.length - 1] = row.slice(0, x) + ch + row.slice(x + 1);
      x++;
    }
  }
  return { rows: rows.slice(-ROWS), x };
}

/** Returns what puts a text on the screen. `mode` is told how many columns there are; `only` fixes them. */
export function vga(canvas: HTMLCanvasElement, mode: (cols: number) => void, only?: 40 | 80): (text: string) => void {
  const g = canvas.getContext('2d')!;
  const font = Uint8Array.from(atob(VGA_FONT), (c) => c.charCodeAt(0));
  let text = '';
  let cols = 0;
  // Larger than it is shown, so that it stays sharp at sizes between whole pixels.
  const BY = 2;
  const draw = () => {
    const { clientWidth: wide, clientHeight: tall } = canvas.parentElement!;
    if (!wide || !tall) return;
    const now = only ?? (wide < 460 ? 40 : 80);
    if (now !== cols) mode((cols = now));
    canvas.width = cols * 8 * BY;
    const high = Math.min(ROWS, Math.max(3, Math.floor(tall / ((wide / cols) * 2))));
    canvas.height = high * 16 * BY;
    const { rows: all, x } = layout(text, cols);
    const rows = all.slice(-high);
    const pic = g.createImageData(canvas.width, canvas.height);
    const at = new Uint32Array(pic.data.buffer).fill(0xff000000);
    const dot = (px: number, py: number) => {
      for (let j = 0; j < BY; j++) at.fill(0xffaaaaaa, (py * BY + j) * canvas.width + px * BY, (py * BY + j) * canvas.width + (px + 1) * BY);
    };
    rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++)
        for (let y = 0; y < 16; y++) {
          const bits = font[(row.charCodeAt(c) & 255) * 16 + y];
          for (let k = 0; k < 8; k++) if (bits & (128 >> k)) dot(c * 8 + k, r * 16 + y);
        }
    });
    // The cursor is the last two rows of its cell.
    for (let k = 0; k < 8; k++) for (const y of [13, 14]) dot(Math.min(x, cols - 1) * 8 + k, (rows.length - 1) * 16 + y);
    g.putImageData(pic, 0, 0);
  };
  new ResizeObserver(draw).observe(canvas.parentElement!);
  return (t) => {
    text = t;
    draw();
  };
}
