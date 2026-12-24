// What the real tools do, for the tests of the small machine on the home page (src/panels/asm86.ts and
// emu86.ts): how NASM encodes scripts/machine/instructions.txt, what it says to the mistakes in
// scripts/machine/mistakes.txt, and what an i386 in QEMU answers to some hundred instructions on random
// registers and to calls of its BIOS. Needs NASM and QEMU; writes tests/fixtures/machine.
//
//   node scripts/machine.mjs [nasm] [qemu-system-i386]
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const [nasm = 'nasm', qemu = 'qemu-system-i386'] = process.argv.slice(2);
const here = new URL('./machine/', import.meta.url);
const out = new URL('../tests/fixtures/machine/', import.meta.url);
const dir = mkdtempSync(join(tmpdir(), 'machine-'));
const read = (f) => readFileSync(new URL(f, here), 'utf8').replace(/\r/g, '');

/** What NASM makes of a source: its bytes, or null; and what it says. */
function assemble(source) {
  writeFileSync(join(dir, 'boot.asm'), source);
  rmSync(join(dir, 'boot.bin'), { force: true });
  const r = spawnSync(nasm, ['-f', 'bin', 'boot.asm', '-o', 'boot.bin'], { cwd: dir, encoding: 'utf8' });
  if (r.error) throw r.error;
  const bytes = existsSync(join(dir, 'boot.bin')) ? readFileSync(join(dir, 'boot.bin')) : null;
  return { bytes, says: r.stderr.replace(/\r/g, '').trim() };
}
/** Boots a disk in QEMU and returns what it sends to the serial port until it switches itself off. */
function boot(source) {
  const { bytes, says } = assemble(source);
  if (!bytes) throw new Error(says);
  writeFileSync(join(dir, 'disk.img'), bytes);
  const r = spawnSync(qemu, ['-machine', 'pc', '-m', '16M', '-drive', 'format=raw,file=disk.img', '-serial', 'file:sent.bin', '-display', 'none', '-device', 'isa-debug-exit,iobase=0xf4,iosize=0x04', '-no-reboot'], { cwd: dir, timeout: 60000, encoding: 'utf8' });
  if (r.error) throw r.error;
  return { disk: bytes, sent: readFileSync(join(dir, 'sent.bin')) };
}

// ---- NASM ----------------------------------------------------------------------------------------------

const version = spawnSync(nasm, ['-v'], { encoding: 'utf8' }).stdout.trim();
const instructions = read('instructions.txt').split('\n').filter(Boolean).map((line) => {
  const { bytes, says } = assemble(`bits 16\norg 0x7c00\n${line}\n`);
  if (!bytes || says) throw new Error(`${line}: ${says}`);
  return [line, bytes.toString('hex')];
});
const mistakes = read('mistakes.txt').split(/^----\n/m).map((source) => {
  const { bytes, says } = assemble(source);
  return [source, says, bytes ? bytes.toString('hex') : null];
});
writeFileSync(new URL('nasm.json', out), `${JSON.stringify({ version, instructions, mistakes }, null, 1)}\n`);

// ---- QEMU: the processor -------------------------------------------------------------------------------

let seed = 7936;
const random = (n) => Math.floor(((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000) * n);
const one = (list) => list[random(list.length)];
const word = () => one([0, 1, 2, 5, 0x7f, 0x80, 0xff, 0x100, 0x7fff, 0x8000, 0x8001, 0xffff, 0xfffe, random(65536), random(65536), random(65536), random(65536)]);
const byte = () => one([0, 1, 0x7f, 0x80, 0xff, random(256), random(256)]);
const hex = (n, digits = 4) => `0x${(n & (digits === 2 ? 255 : 65535)).toString(16).padStart(digits, '0')}`;
const W = ['ax', 'cx', 'dx', 'bx', 'bp', 'si', 'di'];
const B = ['al', 'cl', 'dl', 'bl', 'ah', 'ch', 'dh', 'bh'];
/** The flags that an instruction defines: the manuals leave the others open. */
const ALL = 0x0ed5;
const LOGIC = 0x0ec5; // not the carry between the halves of a byte
const SHIFT = 0x06c5; // and not the overflow of more than one place
const MUL = 0x0e01;
const DIV = 0x0600;
const DECIMAL = 0x06c4;
const tests = [];
const test = (text, defined = ALL, registers = {}) => tests.push({ text, defined, registers });
const times = (n, f) => Array.from({ length: n }, f);
/** A place in the 32 bytes that every test may use, and the registers it needs. */
const place = () => one([['[0x606]', {}], ['[bx]', { bx: 0x604 }], ['[bx+si+2]', { bx: 0x608, si: one([0, 2, 4]) }], ['[ds:bp+di+1]', { bp: 0x60a, di: one([0, 1, 3]) }], ['[bx+di]', { bx: 0x600, di: one([0, 1, 3]) }], ['[0x600+si]', { si: one([0, 2, 4]) }], ['[bp+si-1]', { bp: 0x606, si: 4 }]]);

for (const name of ['add', 'or', 'adc', 'sbb', 'and', 'sub', 'xor', 'cmp']) {
  const flags = ['or', 'and', 'xor'].includes(name) ? LOGIC : ALL;
  times(18, () => test(`${name} ${one([() => `${one(B)}, ${one(B)}`, () => `${one(W)}, ${one(W)}`, () => `${one(B)}, ${hex(byte(), 2)}`, () => `${one(W)}, ${hex(word())}`])()}`, flags));
  times(10, () => {
    const [at, registers] = place();
    test(`${name} ${one([() => `${at}, ${one(B)}`, () => `${at}, ${one(W)}`, () => `${one(['al', 'cl', 'ah'])}, ${at}`, () => `${one(['ax', 'cx', 'dx'])}, ${at}`, () => `byte ${at}, ${hex(byte(), 2)}`, () => `word ${at}, ${hex(word())}`])()}`, flags, registers);
  });
}
for (const name of ['inc', 'dec', 'neg', 'not']) {
  times(5, () => test(`${name} ${one([...B, ...W])}`));
  times(3, () => {
    const [at, registers] = place();
    test(`${name} ${one(['byte', 'word'])} ${at}`, ALL, registers);
  });
}
times(8, () => test(`test ${one([() => `${one(B)}, ${one(B)}`, () => `${one(W)}, ${one(W)}`, () => `${one(B)}, ${hex(byte(), 2)}`, () => `${one(W)}, ${hex(word())}`])()}`, LOGIC));
for (const name of ['shl', 'shr', 'sar', 'rol', 'ror', 'rcl', 'rcr']) {
  const target = () => one([...B, ...W].filter((r) => !r.includes('c')));
  times(3, () => test(`${name} ${target()}, 1`, LOGIC));
  times(3, () => test(`${name} ${target()}, ${1 + random(9)}`, SHIFT));
  times(4, () => test(`${name} ${target()}, cl`, SHIFT, { cx: one([0, 1, 2, 4, 7, 8, 9, 15, 16, 17, 31, 32, 33, random(256)]) }));
}
times(7, () => ['mul', 'imul'].forEach((name) => (test(`${name} ${one(B)}`, MUL), test(`${name} ${one(W)}`, MUL))));
times(5, () => (test(`imul ${one(W)}, ${one(W)}, ${one([5, -3, 100, 300, -1000])}`, MUL), test(`imul ${one(W)}, ${one(W)}`, MUL)));
times(7, () => {
  const small = 1 + random(255);
  test('div bl', DIV, { bx: small, ax: random(small * 255) });
  const large = 1 + random(65535);
  test('div cx', DIV, { cx: large, dx: random(large), ax: random(65536) });
  const by = one([3, -3, 17, -90, 127, -128]);
  test('idiv bl', DIV, { bx: by & 255, ax: (one([1, -1]) * random(Math.abs(by) * 126)) & 0xffff });
  const wide = one([3, -3, 170, -9000, 32767]);
  const all = one([1, -1]) * random(Math.abs(wide) * 32000);
  test('idiv cx', DIV, { cx: wide & 0xffff, ax: all & 0xffff, dx: (all >> 16) & 0xffff });
});
times(4, () => {
  for (const name of ['cbw', 'cwd', 'lahf', 'sahf', 'cmc', 'clc', 'stc', 'pusha\n inc ax\n popa', 'pushf\n pop ax\n and ax, 0x0fd5', 'les si, [0x604]\n mov ax, es\n push word 0\n pop es']) test(name);
  test('aam', DECIMAL);
  test('aad', DECIMAL);
  test('xlatb', ALL, { bx: 0x600, ax: 0x1200 | random(32) });
  test(`xchg ${one(W)}, ${one(W)}`);
  test(`xchg ${one(B)}, ${one(B)}`);
  test(`push ${one(W)}\n pop ${one(W)}`);
  test(`push ${hex(word())}\n pop ${one(W)}`);
  test(`lea ${one(W)}, [bx+si+${random(300)}]`);
  test(`lea ${one(W)}, [bp-${random(300)}]`);
});
times(14, () => {
  const [at, registers] = place();
  test(one([`mov ${at}, ${one(B)}`, `mov ${at}, ${one(W)}`, `mov ${one(['al', 'ah', 'cx', 'ax'])}, ${at}`, `mov byte ${at}, ${hex(byte(), 2)}`, `mov word ${at}, ${hex(word())}`, `xchg ${one(['al', 'cx', 'dx'])}, ${at}`, `push word ${at}\n pop word [0x610]`]), ALL, registers);
});
for (const name of ['lodsb', 'lodsw', 'stosb', 'stosw', 'movsb', 'movsw', 'cmpsb', 'cmpsw', 'scasb', 'scasw']) times(3, () => test(`${one(['', 'std\n '])}${name}\n cld`, ALL, { si: 0x604 + random(8), di: 0x60a + random(8) }));
for (const name of ['rep movsb', 'rep movsw', 'rep stosb', 'rep stosw', 'rep lodsb', 'repe cmpsb', 'repne scasb', 'repe scasb', 'repne cmpsw']) times(3, () => test(name, ALL, { si: 0x600 + random(8), di: 0x608 + random(8), cx: random(6) }));
for (const name of ['jo', 'jno', 'jc', 'jnc', 'jz', 'jnz', 'jna', 'ja', 'js', 'jns', 'jp', 'jnp', 'jl', 'jge', 'jle', 'jg']) times(4, () => test(`${name} .there\n mov al, 0x55\n.there:`));
for (const name of ['loop', 'loope', 'loopne']) times(4, () => test(`mov bx, 0\n.again: inc bx\n cmp bx, ${1 + random(4)}\n ${name} .again`, ALL, { cx: 1 + random(6) }));
for (const cx of [0, 1]) test('jcxz .there\n mov al, 0x55\n.there:', ALL, { cx });
test('call .there\n jmp .end\n.there: mov ax, 0x1234\n ret\n.end:');
test('push word 7\n call .there\n jmp .end\n.there: mov bp, sp\n mov ax, [bp+2]\n ret 2\n.end:');
test('call 0:.there\n jmp .end\n.there: mov ax, 0x4321\n retf\n.end:');
test('pushf\n push cs\n push word .end\n iret\n.end:');
test('mov ax, .end\n jmp ax\n nop\n.end: xor ax, ax');
test('jmp 0:.end\n nop\n.end:');
test('int 0x12');

/** A first sector that loads the others and jumps to them, and what sends a byte. */
const start = (first = '') => `bits 16
org 0x7c00
${first} xor ax, ax
 mov ds, ax
 mov es, ax
 mov ss, ax
 mov sp, 0x7000
 mov ax, 0x0200 + SECTORS
 mov cx, 2
 mov dx, 0x0080
 mov bx, 0x7e00
 int 0x13
 jmp main
send: push dx
 push ax
 mov dx, 0x3fd
.wait: in al, dx
 test al, 0x20
 jz .wait
 pop ax
 mov dx, 0x3f8
 out dx, al
 pop dx
 ret
`;
const end = ` mov al, 0
 out 0xf4, al
 cli
 hlt
stop:
SECTORS equ (stop - main + 511) / 512
 times (SECTORS + 1) * 512 - ($ - $$) db 0
`;
const body = tests.map(({ text, registers }, i) => {
  const r = { ax: word(), bx: word(), cx: word(), dx: word(), si: word(), di: word(), bp: word(), ...registers };
  return `test${i}: call init\n push word ${hex((random(65536) & 0x08d5) | 0x0202)}\n popf\n${Object.entries(r).map(([k, v]) => ` mov ${k}, ${hex(v)}`).join('\n')}\n ${text}\n call dump`;
});
// First it sends the registers as the BIOS leaves them; then, after each test, the flags, the registers and
// the 32 bytes.
const cpu = boot(`${start(' pushf\n pusha\n push ds\n push es\n push ss\n push cs\n mov bp, sp\n mov cx, 26\nfirst: mov al, [bp]\n inc bp\n call send\n loop first\n')}init: mov si, pattern
 mov di, 0x600
 mov cx, 32
 cld
 rep movsb
 ret
pattern: db ${times(32, byte).join(', ')}
dump: pushf
 pusha
 cld
 mov bp, sp
 mov cx, 18
.registers: mov al, [bp]
 inc bp
 call send
 loop .registers
 mov si, 0x600
 mov cx, 32
.memory: lodsb
 call send
 loop .memory
 popa
 popf
 ret
 times 510 - ($ - $$) db 0
 dw 0xaa55
main:
${body.join('\n')}
${end}`);
if (cpu.sent.length !== 26 + tests.length * 50) throw new Error(`QEMU sent ${cpu.sent.length} bytes for ${tests.length} tests`);

// ---- QEMU: the screen ----------------------------------------------------------------------------------

const print = (text) => ` mov si, .text\n.next: lodsb\n test al, al\n jz .end\n mov ah, 0x0e\n mov bx, 7\n int 0x10\n jmp .next\n.text: db ${text}, 0\n.end:`;
const screens = {
  'text wraps at the edge and scrolls': ' mov ax, 3\n int 0x10\n mov cx, 2300\n mov bx, 7\n.next: mov ax, 0x0e41\n add al, cl\n and al, 0x3f\n add al, 0x30\n int 0x10\n loop .next',
  'returns, line feeds, backspaces and a bell': ` mov ax, 3\n int 0x10\n${print('"abc", 8, "X", 13, "Y", 10, "Z", 7, 8, 8, 8, 8, "Q", 10, 10, "end"')}`,
  'a character often, in colours': ' mov ax, 3\n int 0x10\n mov dx, 0x0304\n mov ah, 2\n mov bh, 0\n int 0x10\n mov ax, 0x0923\n mov bx, 0x001e\n mov cx, 200\n int 0x10\n mov ax, 0x0e24\n int 0x10',
  'another one, keeping the colours': ' mov ax, 0x0a40\n mov bx, 0x004f\n mov cx, 3\n int 0x10',
  'a part scrolls up': ' mov ax, 0x0602\n mov bh, 0x2f\n mov cx, 0x0205\n mov dx, 0x0828\n int 0x10',
  'a part scrolls down': ' mov ax, 0x0701\n mov bh, 0x4e\n mov cx, 0x0100\n mov dx, 0x074f\n int 0x10',
  'a part is emptied': ' mov ax, 0x0600\n mov bh, 0x5a\n mov cx, 0x0a0a\n mov dx, 0x0c14\n int 0x10',
  'the last line scrolls': ' mov dx, 0x184e\n mov ah, 2\n mov bh, 0\n int 0x10\n mov ax, 0x0921\n mov bx, 0x0033\n mov cx, 2\n int 0x10\n mov cx, 4\n.next: mov ax, 0x0e2b\n mov bx, 7\n int 0x10\n loop .next',
  'texts at a place': ' push cs\n pop es\n mov bp, .plain\n mov cx, 5\n mov dx, 0x0c30\n mov bx, 0x001b\n mov ax, 0x1300\n int 0x10\n mov dx, 0x0d30\n mov ax, 0x1301\n int 0x10\n mov bp, .coloured\n mov dx, 0x0e30\n mov ax, 0x1303\n int 0x10\n jmp .end\n.plain: db "hello"\n.coloured: db "h", 1, "e", 2, "l", 3, "l", 4, "o", 5\n.end:',
  'what is there is read back': ' mov ah, 2\n mov bh, 0\n mov dx, 0x0c30\n int 0x10\n mov ah, 8\n mov bh, 0\n int 0x10\n mov [0x700], ax\n mov ah, 3\n mov bh, 0\n int 0x10\n mov [0x702], dx\n mov ah, 0x0f\n int 0x10\n mov [0x704], ax\n mov ah, 1\n int 0x16\n pushf\n pop ax\n and ax, 0x40\n mov [0x706], ax',
  'a sector is read': ' mov ax, 0x0201\n mov cx, 2\n mov dx, 0x0080\n mov bx, 0x5000\n int 0x13\n mov [0x700], ax\n pushf\n pop ax\n and ax, 1\n mov [0x702], ax\n mov ax, [0x5000]\n mov [0x704], ax',
  'a program writes to the screen itself': ' mov ax, 0xb800\n mov es, ax\n mov di, 160*5+20\n mov ax, 0x1f58\n mov cx, 30\n cld\n rep stosw\n mov word [es:0], 0x4e2a\n push ds\n push es\n pop ds\n mov si, 0\n mov di, 160*20\n mov cx, 80\n rep movsw\n pop ds',
};
// After each: the cursor, eight bytes of answers, and the 4000 bytes of the screen.
const video = boot(`${start()}dump: xor ax, ax
 mov ds, ax
 mov al, [0x450]
 call send
 mov al, [0x451]
 call send
 mov si, 0x700
 mov cx, 8
.answers: lodsb
 call send
 loop .answers
 mov ax, 0xb800
 mov ds, ax
 xor si, si
 mov cx, 4000
.screen: lodsb
 call send
 loop .screen
 xor ax, ax
 mov ds, ax
 mov es, ax
 ret
 times 510 - ($ - $$) db 0
 dw 0xaa55
main: cld
 mov di, 0x700
 mov cx, 8
 rep stosb
${Object.values(screens).map((s, i) => `screen${i}:\n${s}\n call dump`).join('\n')}
${end}`);
if (video.sent.length !== Object.keys(screens).length * 4010) throw new Error(`QEMU sent ${video.sent.length} bytes of screens`);

const which = spawnSync(qemu, ['--version'], { encoding: 'utf8' }).stdout.split('\n')[0].trim();
const pack = ({ disk, sent }) => ({ disk: disk.toString('base64'), sent: sent.toString('base64') });
const all = { version: which, cpu: { ...pack(cpu), tests: tests.map((t) => [t.text, t.defined]) }, video: { ...pack(video), screens: Object.keys(screens) } };
writeFileSync(new URL('qemu.json.gz', out), gzipSync(JSON.stringify(all), { level: 9 }));
rmSync(dir, { recursive: true, force: true });
console.log(`${version}: ${instructions.length} instructions, ${mistakes.length} mistakes\n${which}: ${tests.length} instructions, ${Object.keys(screens).length} screens`);
