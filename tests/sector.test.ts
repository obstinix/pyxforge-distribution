import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { describeSector } from '../src/panels/sector';

const lst = readFileSync(new URL('../src/data/boot-sector/boot.lst', import.meta.url), 'utf8');

describe('describeSector', () => {
  const info = describeSector(lst);
  it('names every byte', () => {
    expect(info).toHaveLength(512);
    expect(info.every((b) => b.what.length > 0)).toBe(true);
  });
  it('maps instructions, the message, padding and the signature', () => {
    expect(info[0].what).toBe('cli');
    expect(info[0x0b].what).toBe('mov sp, 0x7c00');
    expect(info[0x31].what).toBe('message: “P”');
    expect(info[0x4a].what).toBe('message: the string’s end');
    expect(info[0x100].what).toMatch(/padding/);
    expect(info[510].value).toBe(0x55);
    expect(info[511].what).toMatch(/signature/);
  });
});
