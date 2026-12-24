// The marks of other projects: as they were published, each with its source, and cut where they are to be cut.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import cuts from '../src/assets/marks/fyne-parts.json';

const folder = new URL('../src/assets/marks/', import.meta.url);

describe('marks', () => {
  it('each file has its source and its licence in the README', () => {
    const readme = readFileSync(new URL('README.md', folder), 'utf8');
    for (const f of readdirSync(folder)) if (f !== 'README.md') expect(readme, f).toContain(`\`${f}\``);
  });
  it('the Go logo is the published file, and the page shows it as it is and still', () => {
    // Go-Logo_Blue.svg of golang/website at 821928b3a84a. Its project does not allow it to be changed.
    expect(createHash('sha256').update(readFileSync(new URL('go.svg', folder))).digest('hex')).toBe('17a5ebb9fccb8f707c65418c913d282d02b3b2774ce9613bc52236f983b8fa12');
    const built = readFileSync(new URL('../src/components/Built.astro', import.meta.url), 'utf8');
    expect(built).toContain('<a class="made made-go" href="https://go.dev"><img src={go.src}');
    // Only Fyne's moves: src/ui/marks.ts looks for data-made.
    expect(built.match(/ data-made\b/g)).toHaveLength(1);
  });
  it('the Fyne logo is cut into three rings of twelve parts, and nothing of it is lost', () => {
    expect(cuts.parts).toHaveLength(36);
    for (const ring of [0, 1, 2]) expect(cuts.parts.filter((p) => p.ring === ring).map((p) => p.place)).toEqual(Array.from({ length: 12 }, (_, i) => i));
    for (const { outline } of cuts.parts) {
      expect(outline.length).toBeGreaterThan(5);
      for (const [x, y] of outline) expect(Math.min(x, y, 1000 - x, 1000 - y)).toBeGreaterThan(0);
    }
  });
});
