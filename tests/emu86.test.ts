import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOOT_BIN } from '../src/panels/bootbin';
import { message } from '../src/panels/message';
import { bootable, decode, listing, makeMemory, reset, run, step, ORG } from '../src/panels/emu86';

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

describe('a sector somebody typed over', () => {
  it('prints another message, and leaves the original alone', () => {
    const c = run(reset(), makeMemory(new Map([[0x31, 0x4a]])));
    expect(c.screen).toBe('JyxForge boot sector OK\r\n');
    expect(run(reset(), makeMemory()).screen).toBe('PyxForge boot sector OK\r\n');
  });
  it('runs the instructions a visitor may write', () => {
    // mov al, 0x41; add al, 1; cmp al, 0x42; jnz +2; inc bx; nop; hlt
    const code = [0xb0, 0x41, 0x04, 0x01, 0x3c, 0x42, 0x75, 0x02, 0x43, 0x90, 0xf4];
    const c = run(reset(), makeMemory(new Map(code.map((v, i) => [i, v]))));
    expect([c.ax & 0xff, c.bx, c.halted, c.fault]).toEqual([0x42, 1, true, null]);
    expect(listing(makeMemory(new Map(code.map((v, i) => [i, v]))), ORG + 11).map((i) => i.text)).toEqual(['mov al, 0x41', 'add al, 0x01', 'cmp al, 0x42', 'jnz 0x7c0a', 'inc bx', 'nop', 'hlt']);
  });
  it('stops at a byte it does not know, and says so', () => {
    const c = run(reset(), makeMemory(new Map([[0, 0x0f]])));
    expect(c.fault).toContain('0x0f');
    expect(c.ip).toBe(ORG);
  });
  it('is not booted without 55 AA at its end', () => {
    expect(bootable(makeMemory())).toBe(true);
    expect(bootable(makeMemory(new Map([[511, 0]])))).toBe(false);
  });
  it('prints whatever is written over its message, and its line end', () => {
    for (const text of ['Hello, ring 0', '', 'x'.repeat(40), 'tab\tand é']) {
      const c = run(reset(), makeMemory(message(text)));
      expect(c.serial).toBe(`${text.slice(0, 23).replace(/[^ -~]/g, '?')}\r\n`);
      expect(c.halted).toBe(true);
    }
    expect([...message('PyxForge boot sector OK')].every(([i, v]) => v === makeMemory()[ORG + i])).toBe(true);
  });
});
