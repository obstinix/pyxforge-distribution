// The characters of the site as a texture: one row of cells per bed, drawn from the mono face.
import { BEDS } from '../lib/beds';

export const ATLAS_COLS = 4;

export async function glyphAtlas(cellW: number, cellH: number, font: number): Promise<HTMLCanvasElement> {
  await document.fonts.load(`700 ${font}px "Martian Mono"`).catch(() => []);
  const c = document.createElement('canvas');
  c.width = cellW * ATLAS_COLS;
  c.height = cellH * BEDS.length;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.font = `700 ${font}px "Martian Mono", ui-monospace, monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  BEDS.forEach((b, row) => [...b.chars].forEach((ch, i) => {
    const m = g.measureText(ch);
    // Centre each mark on its own ink, so dots and dashes sit in the middle of their cells.
    const dy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    g.fillText(ch, (i + 0.5) * cellW, (row + 0.5) * cellH + dy);
  }));
  return c;
}
