// The small assembler of the home page against NASM itself: tests/fixtures/machine/nasm.json is what NASM
// 3.01 makes of the same lines (scripts/machine.mjs).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { assemble, say } from '../src/panels/asm86';
import { BOOT_BIN } from '../src/panels/bootbin';
import { makeMemory, press, reset, run } from '../src/panels/emu86';
import nasm from './fixtures/machine/nasm.json';

const read = (f: string) => readFileSync(new URL(`../src/data/boot-sector/${f}`, import.meta.url), 'utf8').replace(/\r/g, '');
const BOOT = read('boot.asm');
const hex = (b: Uint8Array | null) => b && Buffer.from(b).toString('hex');
/** Boots what a source assembles to, and lets it run. */
const boot = (source: string) => {
  const { bytes, notes } = assemble(source);
  expect(notes.map(say)).toEqual([]);
  return run(reset(bytes!), makeMemory(bytes!), 100000);
};
const words = (source: string) => assemble(source).notes.map(say);

describe('the assembler and the boot sector', () => {
  it('makes exactly the 512 bytes that NASM makes, and the same listing', () => {
    const built = assemble(BOOT);
    expect(built.notes).toEqual([]);
    expect(hex(built.bytes)).toBe(hex(BOOT_BIN));
    expect(built.listing).toBe(read('boot.lst'));
    expect(built.symbols.get('message')).toBe(0x7c31);
    expect(built.symbols.get('serial_put.wait')).toBe(0x7c22);
    expect(built.lines.find((l) => l.line === 22)).toMatchObject({ at: 0x7c17, len: 2 });
  });
  it('builds another message, and it is printed', () => {
    const c = boot(BOOT.replace('PyxForge boot sector OK', 'Hello from the browser'));
    expect(c.screen).toBe('Hello from the browser\r\n');
    expect(c.serial).toBe(c.screen);
    expect(c.halted).toBe(true);
  });
  it('builds a loop that was not there', () => {
    const c = boot(BOOT.replace('    mov si, message\n', "    mov cx, 5\n    mov al, '1'\n.count:\n    mov ah, 0x0e\n    int 0x10\n    inc al\n    loop .count\n    mov si, message\n"));
    expect(c.screen).toBe('12345PyxForge boot sector OK\r\n');
  });
  it('builds a program that waits for keys', () => {
    const { bytes } = assemble("bits 16\norg 0x7c00\nagain: mov ah, 0\n int 0x16\n cmp al, 'q'\n je done\n mov ah, 0x0e\n int 0x10\n jmp again\ndone: cli\n hlt\n times 510 - ($ - $$) db 0\n dw 0xaa55\n");
    const [c, m] = [reset(bytes!), makeMemory(bytes!)];
    for (const key of 'hi!') {
      expect(run(c, m).asks).toBe(true);
      press(c, 0, key.charCodeAt(0));
    }
    press(c, 0x10, 'q'.charCodeAt(0));
    expect(run(c, m)).toMatchObject({ screen: 'hi!', halted: true, fault: null });
  });
});

describe('mistakes in the boot sector', () => {
  const line = (text: string) => BOOT.split('\n').findIndex((l) => l.includes(text)) + 1;
  it('a label that does not exist', () => {
    expect(words(BOOT.replace('jz halt', 'jz haltt'))).toEqual(["boot.asm:20: error: symbol `haltt' not defined"]);
    expect(assemble(BOOT.replace('jz halt', 'jz haltt')).bytes).toBeNull();
  });
  it('a typing mistake, at the right line', () => {
    expect(line('mov ah, 0x0e')).toBe(21);
    expect(words(BOOT.replace('mov ah, 0x0e', 'mvo ah, 0x0e'))).toEqual(["boot.asm:21: error: instruction expected, found `mvo ah'"]);
  });
  it('a jump that does not reach', () => {
    const far = BOOT.replace('serial_put:\n', 'serial_put:\n    times 130 nop\n');
    expect(words(far.replace('jmp .next', 'jmp short halt'))).toEqual(['boot.asm:24: error: short jump is out of range', 'boot.asm:24: warning: signed byte exceeds bounds [-w+number-overflow]']);
    // Without `short` it takes the longer form, and works.
    expect(boot(far).screen).toBe('PyxForge boot sector OK\r\n');
  });
  it('a sector that is too long', () => {
    expect(words(BOOT.replace('PyxForge boot sector OK', 'x'.repeat(480)))).toEqual(['boot.asm:46: error: TIMES value -22 is negative']);
  });
  it('says no more than what is wrong: labels are looked at when every line can be read', () => {
    expect(words('    jmp nowhere\n    mvo ax, 1\n')).toEqual(["boot.asm:2: error: instruction expected, found `mvo ax'"]);
  });
});

describe('NASM', () => {
  it(`encodes ${nasm.instructions.length} instructions the same way`, () => {
    for (const [source, bytes] of nasm.instructions) expect(hex(assemble(`bits 16\norg 0x7c00\n${source}\n`).bytes), source).toBe(bytes);
  });
  it(`says the same words to ${nasm.mistakes.length} mistakes`, () => {
    for (const [source, says, bytes] of nasm.mistakes) {
      const built = assemble(source!);
      expect(built.notes.map(say).join('\n'), source!).toBe(says);
      expect(hex(built.bytes), source!).toBe(bytes);
    }
  });
});

describe('what goes beyond one file', () => {
  it('knows %define, equ and included files, whose own lines are named', () => {
    const files: Record<string, string> = { 'print.inc': 'print:\n    mov ah, 0x0e\n    int 0x10\n    ret\n' };
    const source = '%define LETTER \'A\'\nbits 16\norg 0x7c00\ntimes_ equ 3\n    mov cx, times_\n.again: mov al, LETTER\n    call print\n    loop .again\n    cli\n    hlt\n%include "print.inc"\n';
    const { bytes, notes } = assemble(source, 'boot.asm', (f) => files[f] ?? null);
    expect(notes).toEqual([]);
    expect(run(reset(bytes!), makeMemory(bytes!)).screen).toBe('AAA');
    files['print.inc'] = files['print.inc'].replace('int 0x10', 'itn 0x10');
    expect(assemble(source, 'boot.asm', (f) => files[f] ?? null).notes.map(say)).toEqual(["print.inc:3: error: instruction expected, found `itn 0x10'"]);
  });
  it('comes to an end whatever is typed', () => {
    for (const source of ['times 99999999 db 0', 'times 1000000 times 9 nop', '%define a a\nmov ax, a', 'a equ a', 'a equ b\nb equ a', 'x: times x db 0', '%include "boot.asm"', '((((((((', "'", '`\\', '\u0000\u0001', 'db "ü€😀"', ':::', '[', ']', '%', 'mov', ',,,', 'x: x: x:', 'jmp short $+$$'])
      expect(() => assemble(source, 'boot.asm', () => source), source).not.toThrow();
  });
});
