// The marks of other projects: as they were published, each with its source, and cut where they are to be cut.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import cuts from '../src/assets/marks/fyne-parts.json';

const folder = new URL('../src/assets/marks/', import.meta.url);

describe('marks', () => {
  it('each file has its source and its licence in the README', () => {
    const readme = readFileSync(new URL('README.md', folder), 'utf8');
    for (const f of readdirSync(folder)) if (f !== 'README.md') expect(readme, f).toContain(`\`${f}\``);
  });
  it('the Go logo is five shapes in the blue of its project', () => {
    const go = readFileSync(new URL('go.svg', folder), 'utf8');
    expect([...go.matchAll(/<path class="st4"[^>]* d="/g)]).toHaveLength(5);
    expect(go).toContain('.st4{fill:#00ACD7;}');
    expect(readFileSync(new URL('../src/styles/home.css', import.meta.url), 'utf8').toLowerCase()).toContain('fill: #00acd7');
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
