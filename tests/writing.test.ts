// How the huge letters of the search are set. The widths here are those of a face with letters of one width.
import { describe, expect, it } from 'vitest';
import { CARET, lay, type Room } from '../src/ui/writing';

const FACE = { wide: (s: string) => s.length * 0.41, x: 0.47 };
const DESK: Room = { left: 60, top: 505, right: 1380, bottom: 873 };
const PHONE: Room = { left: 20, top: 470, right: 370, bottom: 819 };
const set = (text: string, room = DESK, as = text.length) => lay(text, room, FACE, room === DESK ? [9, 16] : [7, 12.5], as);
const TEXTS = ['', 'g', 'gdb', 'qemu', 'boot sector', 'pyxforge.toml', 'debugging a guest in qemu', 'a very long question about breakpoints and memory', 'donaudampfschifffahrtsgesellschaft'];

describe('the huge letters', () => {
  it('stay in their room, cursor and all', () => {
    for (const room of [DESK, PHONE])
      for (const text of TEXTS) {
        const l = set(text, room);
        for (const { text: t, x, y } of l.lines) {
          expect(x, text).toBeGreaterThan(room.left - 9);
          expect(x + FACE.wide(t.trimEnd()) * l.size, text).toBeLessThan(room.right + 9);
          expect(y, text).toBeLessThan(room.bottom + 1);
          expect(y - 0.74 * l.size * l.tall, text).toBeGreaterThan(room.top - 17);
        }
        expect(l.caret.x + CARET.wide * l.size, text).toBeLessThan(room.right + 9);
      }
  });
  it('say what was typed, and are huge', () => {
    for (const text of TEXTS) expect(set(text).lines.map((l) => l.text).join('').replace(/ /g, '')).toBe(text.replace(/ /g, ''));
    // Three letters are as high as the room, and eleven go across the window.
    expect(set('gdb').size).toBeGreaterThan(330);
    const l = set('boot sector');
    expect(l.lines).toHaveLength(1);
    expect((l.caret.x + CARET.wide * l.size - 60) / 1320).toBeGreaterThan(0.75);
  });
  it('stand on whole cells, a whole number of cells high', () => {
    for (const text of TEXTS.slice(1, 7)) {
      const l = set(text);
      expect((l.size * l.tall * FACE.x) / 16, text).toBeCloseTo(Math.round((l.size * l.tall * FACE.x) / 16), 5);
      for (const { x, y } of l.lines) expect([x % 9, y % 16]).toEqual([0, 0]);
    }
  });
  it('stay where they are while somebody types on, or erases', () => {
    const eleven = set('boot sector');
    for (const n of [10, 9, 8]) expect(set('boot sector'.slice(0, n))).toMatchObject({ size: eleven.size, tall: eleven.tall });
    // Erased down to four letters, it is still set for the eleven there were.
    const four = set('boot', DESK, 11);
    expect(four.size).toBe(eleven.size);
    expect(four.lines[0]).toMatchObject({ x: eleven.lines[0].x, y: eleven.lines[0].y });
    expect(set('boot').size).toBeGreaterThan(four.size);
  });
  it('break between words, and inside a word only when it is too long', () => {
    expect(set('boot sector', PHONE).lines.map((l) => l.text.trim())).toEqual(['boot', 'sector']);
    const long = set('donaudampfschifffahrtsgesellschaft', PHONE);
    expect(long.lines.length).toBeGreaterThan(1);
    expect(long.size).toBeGreaterThan(60);
  });
});
