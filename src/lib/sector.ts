// What each of the 512 bytes of boot.bin is, read from NASM's own listing of the build
// (src/data/boot-sector/boot.lst): the instruction or data it belongs to and the source line.
// The home page's plate names any byte the visitor points at with this.
import { BOOT_BIN } from './bootbin';

export interface ByteInfo {
  offset: number;
  value: number;
  what: string; // the instruction, the character, or what the padding is
  line: number | null; // boot.asm line
}

export function describeSector(listing: string): ByteInfo[] {
  const out: ByteInfo[] = Array.from(BOOT_BIN, (value, offset) => ({ offset, value, what: '', line: null }));
  let msg: { start: number; text: string } | null = null;
  for (const raw of listing.split(/\r?\n/)) {
    // "    13 00000009 BC007C                      mov sp, 0x7c00          ; comment"
    const m = raw.match(/^\s*(\d+)\s+([0-9A-F]{8})\s+([0-9A-F[\]<>a-z ]+?)(-?)(?:\s{2,}(.*))?$/);
    if (!m) continue;
    const line = Number(m[1]);
    const off = parseInt(m[2], 16);
    const hex = m[3].replace(/\[|\]/g, '').trim();
    const src = (m[5] ?? '').replace(/;.*$/, '').trim();
    if (/<rep/.test(hex)) {
      for (let i = off; i < 510; i++) out[i] = { ...out[i], what: 'Zero padding up to the signature', line };
      continue;
    }
    const n = hex.replace(/\s/g, '').length / 2;
    if (/^message:/.test(src) || (msg && !src)) {
      if (/^message:/.test(src)) msg = { start: off, text: 'PyxForge boot sector OK' };
      for (let i = off; i < off + n; i++) {
        const v = BOOT_BIN[i];
        const ch = v === 13 ? 'carriage return' : v === 10 ? 'line feed' : v === 0 ? 'the string’s end' : `“${String.fromCharCode(v)}”`;
        out[i] = { ...out[i], what: `message: ${ch}`, line };
      }
      continue;
    }
    if (/^dw 0xaa55/.test(src)) {
      out[510] = { ...out[510], what: 'Boot signature, low byte', line };
      out[511] = { ...out[511], what: 'Boot signature, high byte', line };
      continue;
    }
    for (let i = off; i < off + n && i < 512; i++) out[i] = { ...out[i], what: src, line };
  }
  return out;
}
