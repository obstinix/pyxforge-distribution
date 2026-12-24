import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { BOOT_BIN } from '../src/panels/bootbin';
import { bootable, decode, exec, listing, makeMemory, ORG, press, reset, run, step, tick, VIDEO } from '../src/panels/emu86';

/** A sector with some bytes at its beginning, or somewhere else. */
const sector = (bytes: number[], at = 0) => {
  const s = BOOT_BIN.slice();
  s.set(bytes, at);
  return s;
};

describe('emu86 on the real boot.bin', () => {
  it("has the bytes of NASM's listing", () => {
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
    const m = makeMemory();
    const c = run(reset(), m);
    expect(c.fault).toBeNull();
    expect(c.halted).toBe(true);
    expect(c.screen).toBe('PyxForge boot sector OK\r\n');
    expect(c.serial).toBe('PyxForge boot sector OK\r\n');
    expect(decode(m, c.ip).text).toBe('hlt');
    expect(c.sp).toBe(0x7c00);
    // And it stands in the memory of the screen, grey on black.
    expect(String.fromCharCode(...Array.from({ length: 23 }, (_, i) => m[VIDEO + i * 2]))).toBe('PyxForge boot sector OK');
    expect(m[VIDEO + 1]).toBe(7);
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

describe('a sector with other bytes', () => {
  const on = (bytes: number[]) => {
    const s = sector(bytes);
    return run(reset(s), makeMemory(s));
  };
  it('prints another message, and leaves the original alone', () => {
    const s = sector([0x4a], 0x31);
    expect(run(reset(s), makeMemory(s)).screen).toBe('JyxForge boot sector OK\r\n');
    expect(run(reset(), makeMemory()).screen).toBe('PyxForge boot sector OK\r\n');
  });
  it('runs what it is told, and shows it as text', () => {
    // cli; mov al, 0x41; add al, 1; cmp al, 0x42; jnz +2; inc bx; nop; hlt
    const code = [0xfa, 0xb0, 0x41, 0x04, 0x01, 0x3c, 0x42, 0x75, 0x02, 0x43, 0x90, 0xf4];
    const c = on(code);
    expect([c.ax & 0xff, c.bx, c.halted, c.fault]).toEqual([0x42, 1, true, null]);
    expect(listing(makeMemory(sector(code)), ORG + 12).map((i) => i.text)).toEqual(['cli', 'mov al, 0x41', 'add al, 0x01', 'cmp al, 0x42', 'jnz 0x7c0b', 'inc bx', 'nop', 'hlt']);
  });
  it('stops at a byte it does not know, and says so', () => {
    const c = on([0x0f]);
    expect(c.fault).toContain('0x0f');
    expect(c.ip).toBe(ORG);
    expect(on([0xcd, 0x99]).fault).toBe('unsupported: int 0x99');
    expect(on([0x31, 0xdb, 0xf7, 0xf3]).fault).toBe('divide error');
  });
  it('is not booted without 55 AA at its end', () => {
    expect(bootable(makeMemory())).toBe(true);
    expect(bootable(makeMemory(sector([0], 511)))).toBe(false);
  });
  it('waits on hlt for the clock when interrupts are on, and for ever when they are off', () => {
    // sti; hlt; inc bx; cli; hlt
    const s = sector([0xfb, 0xf4, 0x43, 0xfa, 0xf4]);
    const [c, m] = [reset(s), makeMemory(s)];
    run(c, m);
    expect([c.halted, c.bx]).toEqual([true, 0]);
    tick(c, m);
    run(c, m);
    expect([c.halted, c.bx, m[0x46c]]).toEqual([true, 1, 1]);
    tick(c, m);
    expect(c.halted).toBe(true);
  });
  it('waits for a key, and may write over its own code', () => {
    // mov ah, 0; int 0x16; then: mov byte [0x7c0a], 0x43 (inc bx in the place of dec bx); dec bx; cli; hlt
    const s = sector([0xb4, 0, 0xcd, 0x16, 0xc6, 0x06, 0x0a, 0x7c, 0x43, 0x90, 0x4b, 0xfa, 0xf4]);
    const [c, m] = [reset(s), makeMemory(s)];
    expect(run(c, m).asks).toBe(true);
    press(c, 0x1e, 0x61);
    run(c, m);
    expect([c.ax, c.bx, c.halted]).toEqual([0x1e61, 1, true]);
  });
});

interface Recorded {
  disk: string;
  sent: string;
}
const qemu = JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/machine/qemu.json.gz', import.meta.url))).toString()) as { version: string; cpu: Recorded & { tests: [string, number][] }; video: Recorded & { screens: string[] } };
/** Runs a whole disk and returns all it sends to the serial port. */
function all(disk: Uint8Array): Buffer {
  const [c, m] = [reset(disk), makeMemory(disk)];
  const sent: number[] = [];
  const take = () => {
    for (const x of c.serial) sent.push(x.charCodeAt(0));
    c.serial = '';
  };
  for (let n = 0; n < 5e6 && exec(c, m); n++) if (c.serial.length > 9000) take();
  take();
  expect(c.fault).toBeNull();
  return Buffer.from(sent);
}

describe(`the machine is the one QEMU is (${qemu.version})`, () => {
  const [disk, want] = [qemu.cpu.disk, qemu.cpu.sent].map((s) => Buffer.from(s, 'base64'));
  const got = all(new Uint8Array(disk));
  it('begins with the same registers', () => {
    expect(got.subarray(0, 26).toString('hex')).toBe(want.subarray(0, 26).toString('hex'));
  });
  it(`does the same with ${qemu.cpu.tests.length} instructions on random registers: registers, flags and memory`, () => {
    expect(got.length).toBe(want.length);
    const names = ['di', 'si', 'bp', 'sp', 'bx', 'dx', 'cx', 'ax'];
    qemu.cpu.tests.forEach(([text, defined], i) => {
      const [a, b] = [want, got].map((x) => x.subarray(26 + i * 50, 76 + i * 50));
      const seen = (x: Buffer) => ({ ...Object.fromEntries(names.map((n, k) => [n, x.readUInt16LE(k * 2)])), flags: x.readUInt16LE(16) & defined, memory: x.subarray(18).toString('hex') });
      expect(seen(b), text).toEqual(seen(a));
    });
  });
  it(`shows the same on ${qemu.video.screens.length} screens: letters, colours and cursor`, () => {
    const [disk, want] = [qemu.video.disk, qemu.video.sent].map((s) => Buffer.from(s, 'base64'));
    const got = all(new Uint8Array(disk));
    qemu.video.screens.forEach((name, i) => expect(got.subarray(i * 4010, i * 4010 + 4010).equals(want.subarray(i * 4010, i * 4010 + 4010)), name).toBe(true));
  });
});
