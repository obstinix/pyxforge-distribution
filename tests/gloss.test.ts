import { describe, expect, it } from 'vitest';
import { glossSplit, GLOSSARY } from '../src/lib/gloss';

describe('glossSplit', () => {
  it('glosses GDB/MI but not plain GDB, and keeps the text intact', () => {
    const t = 'QEMU over QMP and its serial port, GDB over GDB/MI, binary inspection.';
    const parts = glossSplit(t);
    expect(parts.map((p) => p.text).join('')).toBe(t);
    expect(parts.filter((p) => p.def).map((p) => p.text)).toEqual(['QMP', 'GDB/MI']);
    expect(parts.find((p) => p.text === 'QMP')?.def).toBe(GLOSSARY.QMP);
  });

  it('glosses a term once per text, and only as a whole word', () => {
    const parts = glossSplit('cgo, then cgo again; not cgofoo');
    expect(parts.filter((p) => p.def)).toHaveLength(1);
    expect(glossSplit('cgofoo').some((p) => p.def)).toBe(false);
  });

  it('returns text without terms as one part', () => {
    expect(glossSplit('nothing here')).toEqual([{ text: 'nothing here' }]);
  });
});
