// A PC's text screen, drawn as QEMU draws it: 80 columns by 25 rows in the font of the video BIOS. A
// panel smaller than that shows the first columns and the last rows, at the size of the real thing.
import { VGA_FONT } from './vgafont';

const COLS = 80;
const ROWS = 25;
/** What is on the screen when the BIOS hands over, read from QEMU's memory at 0xB8000. */
export const BIOS = 'SeaBIOS (version rel-1.17.0-0-gb52ca86e094d-prebuilt.qemu.org)\n\n\niPXE (http://ipxe.org) 00:03.0 CA00 PCI2.10 PnP PMM+06FD2080+06F32080 CA00\n\n\n\nBooting from Hard Disk...\n';

/** Lays text out as teletype output: returns, line feeds, wrapping at the edge, and scrolling. */
export function layout(text: string): { rows: string[]; x: number } {
  const rows: string[] = [''];
  let x = 0;
  for (const ch of text) {
    if (ch === '\r') x = 0;
    else if (ch === '\n') rows.push(''), (x = 0);
    else if (ch === '\b') x = Math.max(0, x - 1);
    else if (ch !== '\x07') {
      if (x === COLS) rows.push(''), (x = 0);
      const row = rows.at(-1)!.padEnd(x);
      rows[rows.length - 1] = row.slice(0, x) + ch + row.slice(x + 1);
      x++;
    }
  }
  return { rows: rows.slice(-ROWS), x };
}

export function vga(canvas: HTMLCanvasElement, cursor: HTMLElement): (text: string) => void {
  const g = canvas.getContext('2d')!;
  const font = Uint8Array.from(atob(VGA_FONT), (c) => c.charCodeAt(0));
  let text = '';
  const draw = () => {
    const box = canvas.parentElement!;
    const cols = Math.min(COLS, Math.floor(box.clientWidth / 8));
    const high = Math.min(ROWS, Math.floor(box.clientHeight / 16));
    if (cols < 1 || high < 1) return;
    canvas.width = cols * 8;
    canvas.height = high * 16;
    canvas.style.width = `${cols * 8}px`;
    const { rows, x } = layout(text);
    const from = Math.max(0, rows.length - high);
    const pic = g.createImageData(canvas.width, canvas.height);
    const at = new Uint32Array(pic.data.buffer).fill(0xff000000);
    rows.slice(from).forEach((row, r) => {
      for (let c = 0; c < Math.min(cols, row.length); c++)
        for (let y = 0; y < 16; y++) {
          const bits = font[(row.charCodeAt(c) & 255) * 16 + y];
          for (let k = 0; k < 8; k++) if (bits & (128 >> k)) at[(r * 16 + y) * canvas.width + c * 8 + k] = 0xffaaaaaa;
        }
    });
    g.putImageData(pic, 0, 0);
    cursor.style.transform = `translate(${Math.min(x, cols - 1) * 8}px, ${(rows.length - from - 1) * 16 + 13}px)`;
  };
  new ResizeObserver(draw).observe(canvas.parentElement!);
  return (t) => {
    text = t;
    draw();
  };
}
