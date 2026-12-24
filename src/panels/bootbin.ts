// The 512 bytes of examples/boot-sector/build/boot.bin, exactly as `pyxforge build` writes them: 74 bytes
// of code and message, zeros, and the BIOS boot signature 55 AA at the end. tests/emu86.test.ts compares
// them with NASM's listing of the same build (src/data/boot-sector/boot.lst).
const CODE = 'fa31c08ed88ec08ed0bc007cfbbe317cac84c07418b40ecd10e80200ebf250bafd03eca82074fb58baf803eec3faf4ebfc507978466f72676520626f6f7420736563746f72204f4b0d0a';

export const BOOT_BIN: Uint8Array = (() => {
  const b = new Uint8Array(512);
  for (let i = 0; i < CODE.length / 2; i++) b[i] = parseInt(CODE.slice(i * 2, i * 2 + 2), 16);
  b[510] = 0x55;
  b[511] = 0xaa;
  return b;
})();
