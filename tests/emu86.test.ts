import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOOT_BIN } from '../src/panels/bootbin';
import { decode, listing, makeMemory, reset, run, step, ORG } from '../src/panels/emu86';

describe('emu86 on the real boot.bin', () => {
  it('has the bytes of NASM\'s listing', () => {
    const lst = readFileSync(new URL('../src/data/boot-sector/boot.lst', import.meta.url), 'utf8');
    for (const m of lst.matchAll(/^\s*\d+ ([0-9A-F]{8}) ([0-9A-F[\]]+)-?(?:\s|$)/gm)) {
      const hex = m[2].split('[')[0]; // an address in brackets is NASM's own, before `org` is added
      const from = parseInt(m[1], 16);
      expect(Buffer.from(BOOT_BIN.slice(from, from + hex.length / 2)).toString('hex').toUpperCase()).toBe(hex);
    }
    expect(BOOT_BIN[510] | (BOOT_BIN[511] << 8)).toBe(0xaa55);
  });

  it('disassembles the code as boot.asm wrote it', () => {
    const l = listing(makeMemory()).map((i) => i.text);
    expect(l.slice(0, 9)).toEqual(['cli', 'xor ax, ax', 'mov ds, ax', 'mov es, ax', 'mov ss, ax', 'mov sp, 0x7c00', 'sti', 'mov si, 0x7c31', 'lodsb']);
    expect(l).toContain('int 0x10');
    expect(l).toContain('call 0x7c1e');
    expect(l.slice(-3)).toEqual(['cli', 'hlt', 'jmp 0x7c2d']);
    expect(l.some((t) => t.startsWith('db'))).toBe(false);
  });

  it('runs to hlt, printing the message on the screen and COM1', () => {
    const c = run(reset(), makeMemory());
    expect(c.fault).toBeNull();
    expect(c.halted).toBe(true);
    expect(c.screen).toBe('PyxForge boot sector OK\r\n');
    expect(c.serial).toBe('PyxForge boot sector OK\r\n');
    expect(decode(makeMemory(), c.ip).text).toBe('hlt');
    expect(c.sp).toBe(0x7c00);
  });

  it('steps one instruction at a time from 0x7C00', () => {
    const m = makeMemory();
    const c = reset();
    expect(c.ip).toBe(ORG);
    expect(step(c, m)?.text).toBe('cli');
    expect(c.intr).toBe(false);
    step(c, m); // xor ax, ax
    expect(c.zf).toBe(true);
    for (let i = 0; i < 6; i++) step(c, m);
    expect(c.si).toBe(0x7c31);
    step(c, m); // lodsb
    expect(c.ax & 0xff).toBe('P'.charCodeAt(0));
  });
});
