// The 512 bytes of examples/boot-sector/build/boot.bin, exactly as `pyxforge build` produced
// them (PyxForge 3.1.0-beta.1, NASM 3.01): 74 bytes of code and message, zero padding, and the
// BIOS boot signature 55 AA at offsets 0x1FE-0x1FF. The hero draws its blocks from these bytes.
const CODE =
  'fa31c08ed88ec08ed0bc007cfbbe317cac84c07418b40ecd10e80200ebf250bafd03eca82074fb58baf803eec3faf4ebfc507978466f72676520626f6f7420736563746f72204f4b0d0a';

export const BOOT_BIN: Uint8Array = (() => {
  const b = new Uint8Array(512);
  for (let i = 0; i < CODE.length / 2; i++) b[i] = parseInt(CODE.slice(i * 2, i * 2 + 2), 16);
  b[510] = 0x55;
  b[511] = 0xaa;
  return b;
})();

export const BLOCK = 8; // bytes per block
export const BLOCKS = 512 / BLOCK; // 64, laid out 8 by 8

export type BlockKind = 'code' | 'pad' | 'sig';

export interface Block {
  index: number;
  offset: number; // byte offset in the sector
  bytes: number[];
  kind: BlockKind;
  weight: number; // 0..1: the block's byte sum against the largest possible
}

export const BLOCK_LIST: Block[] = Array.from({ length: BLOCKS }, (_, i) => {
  const bytes = Array.from(BOOT_BIN.slice(i * BLOCK, i * BLOCK + BLOCK));
  const sum = bytes.reduce((n, x) => n + x, 0);
  const kind: BlockKind = i === BLOCKS - 1 ? 'sig' : sum > 0 ? 'code' : 'pad';
  return { index: i, offset: i * BLOCK, bytes, kind, weight: sum / (BLOCK * 255) };
});

export const hex = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
