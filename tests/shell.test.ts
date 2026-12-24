// The terminal of the home page without its window: the shell, the files, pyxforge and the machine. What
// pyxforge prints is compared with what the released program printed (src/data/cli.json, and the words below,
// which it said to the same broken files).
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import cli from '../src/data/cli.json';
import { BOOT_BIN } from '../src/panels/bootbin';
import { ROWS, VIDEO } from '../src/panels/emu86';
import { dump, Files, HOME } from '../src/panels/files';
import { Machine } from '../src/panels/machine';
import { inspect } from '../src/panels/project';
import { Shell, type Run } from '../src/panels/shell';

const read = (f: string) => readFileSync(new URL(`../src/data/boot-sector/${f}`, import.meta.url), 'utf8').replace(/\r/g, '');
const runs = cli.runs as Record<string, Run>;
let files: Files;
let machine: Machine;
let shell: Shell;
let said: string[];
let opened: string[];
let columns: number;
beforeEach(() => {
  files = new Files({ 'boot.asm': read('boot.asm'), 'pyxforge.toml': read('pyxforge.toml') });
  machine = new Machine();
  said = [];
  opened = [];
  columns = 80;
  let open = false; // a line that has no end yet
  shell = new Shell(files, machine, {
    print: (t) => void (said.push(...t.split('\n')), (open = false)),
    write: (t) => {
      for (const c of t.replace(/\r/g, '')) {
        if (!open) said.push('');
        open = c !== '\n';
        if (open) said[said.length - 1] += c;
      }
    },
    clear: () => void (said = []),
    columns: () => columns,
    edit: (p) => void opened.push(p),
    recorded: async () => runs,
    built: () => {},
  }).remember();
});
/** Runs lines and returns what the last one printed. */
const run = async (...lines: string[]) => {
  for (const l of lines) {
    said = [];
    await shell.run(l);
  }
  return said.join('\n');
};
const change = (f: string, from: string | RegExp, to: string) => files.write(files.at(f), files.text(files.at(f))!.replace(from, to));
const screen = () => Array.from({ length: ROWS }, (_, y) => String.fromCharCode(...Array.from({ length: 80 }, (_, x) => machine.mem[VIDEO + (y * 80 + x) * 2])).trimEnd()).join('\n');
const timeless = (t: string) => t.replace(/\(\d+ms\)/g, '(1ms)').trimEnd();

describe('building and running', () => {
  it('builds what the released program builds, and says it in the same words', async () => {
    expect(timeless(await run('pyxforge build'))).toBe(timeless(runs.build.out));
    expect(shell.status).toBe(0);
    expect(files.read(`${HOME}/build/boot.bin`)).toEqual(BOOT_BIN);
    expect(files.text(`${HOME}/build/boot.lst`)).toBe(read('boot.lst'));
  });
  it('shows a changed message on the screen of the machine', async () => {
    change('boot.asm', 'PyxForge boot sector OK', 'Changed in the editor');
    await run('pyxforge build');
    const out = await run('pyxforge run');
    expect(out).toContain('Changed in the editor');
    expect(screen()).toContain('Booting from Hard Disk...\nChanged in the editor');
    expect(machine.state).toBe('halted');
    expect(shell.status).toBe(0);
  });
  it('tells a typing mistake with its line, and does not boot', async () => {
    change('boot.asm', 'mov ah, 0x0e', 'mvo ah, 0x0e');
    expect(timeless(await run('pyxforge build'))).toBe("Building boot-sector: boot\n\n==> boot: nasm -f bin -l build/boot.lst boot.asm -o build/boot.bin\nboot.asm:21: error: instruction expected, found `mvo ah'\nFAILED boot: exit status 1 (1ms)\n\nBuild failed: 1 error, 0 warnings.");
    expect(shell.status).toBe(1);
    expect(await run('pyxforge run')).toBe("boot.asm:21: error: instruction expected, found `mvo ah'\npyxforge run: the build failed; not booting");
    expect(machine.state).toBe('off');
  });
  it('stops an endless program with Ctrl+C', async () => {
    files.write(files.at('boot.asm'), 'bits 16\norg 0x7c00\nmain: inc bx\n jmp main\n times 510-($-$$) db 0\n dw 0xaa55\n');
    const going = run('pyxforge run');
    await new Promise((r) => setTimeout(r, 90));
    expect(machine.state).toBe('running');
    expect(shell.interrupt()).toBe(true);
    expect(await going).toContain('Machine stopped.');
    expect(machine.cpu.steps).toBeGreaterThan(1000);
    expect(shell.interrupt()).toBe(false);
  });
  it('gives keys to a program that waits for them', async () => {
    files.write(files.at('boot.asm'), "bits 16\norg 0x7c00\n.a: mov ah, 0\n int 0x16\n cmp al, 27\n je .b\n mov ah, 0x0e\n int 0x10\n jmp .a\n.b: cli\n hlt\n times 510-($-$$) db 0\n dw 0xaa55\n");
    const going = run('pyxforge run');
    for (const c of ['h', 'i', '\x1b']) {
      await new Promise((r) => setTimeout(r, 60));
      expect(machine.state).toBe('waiting');
      machine.key(0, c.charCodeAt(0));
    }
    expect(await going).toContain('The machine has halted.');
    expect(screen()).toContain('\nhi');
  });
  it('says what the released program says when pyxforge.toml is not right', async () => {
    const [P, B] = [`${HOME}/pyxforge.toml`, 'pyxforge build: '];
    const parse = `${B}${P}: Failed to parse ${P}: `;
    const cases: [string | RegExp, string, string][] = [
      ['tool = "nasm"', 'tool "nasm"', `${parse}toml: line 7 (last key "profiles.boot"): expected '.' or '=', but got '"' instead`],
      ['tool = "nasm"', 'tool = "nasm', `${parse}toml: line 7 (last key "profiles.boot.tool"): strings cannot contain newlines`],
      ['tool = "nasm"', 'tool =', `${parse}toml: line 7 (last key "profiles.boot.tool"): expected value but found '\\n' instead`],
      ['"build/boot.bin"]', '"build/boot.bin"', `${parse}toml: line 11 (last key "profiles.boot.args"): expected a comma (',') or array terminator (']'), but got '['`],
      ['tool = "nasm"', 'tool = "nasm"\ntool = "nasm"', `${parse}toml: line 8 (last key "profiles.boot.tool"): Key 'profiles.boot.tool' has already been defined.`],
      ['tool = "nasm"', 'tool = "nasm" x', `${parse}toml: line 7 (last key "profiles.boot"): expected a top-level item to end with a newline, comment, or EOF, but got 'x' instead`],
      [/^\[qemu\]/m, '[qemu', `${parse}toml: line 12 (last key "profiles.boot"): expected '.' or ']' to end table name, but got '\\n' instead`],
      ['tool = ', 'tol = ', `${parse}missing field \`tool\` in [profiles.boot]`],
      [/^name = .*\n/m, '', `${parse}missing field \`name\` in [project]`],
    ];
    const was = files.text(P)!;
    for (const [from, to, says] of cases) {
      files.write(P, was);
      change('pyxforge.toml', from, to);
      expect(await run('pyxforge build')).toBe(says);
      expect(shell.status).toBe(1);
    }
    files.write(P, was);
    change('pyxforge.toml', 'tool = "nasm"', 'tool = "gcc"');
    expect(await run('pyxforge build')).toBe('Building boot-sector: boot\nFAILED boot: gcc is not installed or not on PATH\n\nBuild failed: 0 errors, 0 warnings.');
    files.write(P, was);
    change('pyxforge.toml', 'boot.asm", "-o"', 'bot.asm", "-o"');
    expect(timeless(await run('pyxforge build'))).toContain("nasm: fatal: unable to open input file `bot.asm' No such file or directory\nFAILED boot: exit status 1 (1ms)\n\nBuild failed: 1 error, 0 warnings.");
    expect(await run('rm pyxforge.toml', 'pyxforge run')).toBe(`pyxforge run: no pyxforge.toml in ${HOME} or its parents`);
  });
  it('answers the other commands with what the released program printed', async () => {
    for (const k of ['help', 'help-run', 'version', 'doctor', 'info', 'build-list', 'toolchains', 'bad-profile', 'unknown-option']) {
      const text = await run(runs[k].command);
      expect(text.replace(/\n?\(recorded: .*\)$/, ''), k).toBe((runs[k].out + runs[k].err).trimEnd());
      expect(shell.status, k).toBe(runs[k].exit);
    }
    // What was recorded about the project is not said about another one.
    change('boot.asm', 'OK', 'NO');
    expect(await run('pyxforge info')).toContain('only for the project as it was');
  });
  it('looks into a sector as the released program does', async () => {
    expect(inspect(BOOT_BIN)).toBe(runs.inspect.out.trimEnd());
    await run('pyxforge build');
    expect(await run('pyxforge inspect build/boot.bin')).toBe(runs.inspect.out.trimEnd());
    // Its disassembler names a few things differently; the bytes and places are the same.
    const places = (t: string) => t.split('\n').filter((l) => /^ {4}7c/.test(l)).slice(0, 28).map((l) => l.slice(0, 32).trim());
    expect(places(await run('pyxforge inspect build/boot.bin --disasm'))).toEqual(places(runs['inspect-disasm'].out));
  });
});

describe('the debugger commands', () => {
  it('step, regs, break and continue work on the machine', async () => {
    expect(await run('step')).toContain('no machine is running');
    expect(shell.status).toBe(1);
    await run('pyxforge build');
    expect(await run('break halt')).toBe('Stops at 7c2d  halt  boot.asm:40');
    expect(await run('pyxforge run --debug')).toContain('next  cli                     boot.asm:8');
    expect(await run('step 2')).toBe('7c00  cli                     boot.asm:8\n7c01  xor ax, ax              boot.asm:9\n      ax 0000\nnext  mov ds, ax              boot.asm:10');
    expect(await run('regs')).toContain('ip 7c03  flags pf zf\nnext  mov ds, ax              boot.asm:10');
    const out = await run('continue');
    expect(out).toContain('PyxForge boot sector OK\nStopped at 7c2d.\nnext  cli                     boot.asm:40');
    expect(machine.state).toBe('paused');
    expect(await run('break halt')).toBe('No longer stops at 7c2d  halt  boot.asm:40');
    expect(await run('continue')).toContain('The machine has halted.');
    expect(await run('continue')).toContain('the machine has halted');
    expect(await run('break 0x7c17', 'break')).toBe('7c17  boot.asm:22');
    expect(await run('break nowhere')).toBe('break: nowhere: no such label');
  });
  it('a breakpoint is at the beginning of an instruction, and stays with its label or its line', async () => {
    await run('pyxforge build');
    expect(await run('break 7c14')).toBe('Stops at 7c13  boot.asm:20  (7c14 is in the middle of it)');
    expect(await run('break halt')).toBe('Stops at 7c2d  halt  boot.asm:40');
    shell.toggle('boot.asm', 6); // an empty line: the next one with code is cli
    shell.toggle('boot.asm', 22);
    expect(shell.stops().map((s) => s.line)).toEqual([20, 40, 8, 22]);
    change('boot.asm', '    mov si, message', '    mov bx, 7\n    mov si, message');
    await run('pyxforge build');
    // 7c13 is the end of `lodsb; test al, al' now, and what was line 22 is the one before.
    expect(await run('break')).toBe('7c00  start  boot.asm:8\n7c13  start.next  boot.asm:19\n7c18  boot.asm:22\n7c30  halt  boot.asm:41');
    shell.toggle('boot.asm', 8);
    expect(await run('break 0x7c13', 'break 0x7c18', 'pyxforge run')).toContain('PyxForge boot sector OK\nStopped at 7c30.\nnext  cli                     boot.asm:41');
  });
  it('knows the lines of a sector without org, whose labels count from 0', async () => {
    change('boot.asm', 'org 0x7c00', '');
    expect(await run('pyxforge run --debug')).toContain('next  cli                     boot.asm:8');
    expect(await run('break halt', 'break')).toBe('7c2d  halt  boot.asm:40');
    expect(await run('step 8')).toContain('7c0d  mov si, 0x0031          boot.asm:16');
  });
  it('hexdump shows the bytes', async () => {
    await run('pyxforge build');
    const text = await run('hexdump build/boot.bin');
    expect(text.split('\n')[0]).toBe('00000000  fa 31 c0 8e d8 8e c0 8e  d0 bc 00 7c fb be 31 7c  |.1.........|..1||');
    expect(text.split('\n').slice(-4)).toEqual(['00000050  00 00 00 00 00 00 00 00  00 00 00 00 00 00 00 00  |................|', '*', '000001f0  00 00 00 00 00 00 00 00  00 00 00 00 00 00 55 aa  |..............U.|', '00000200']);
    expect(dump(new Uint8Array([65]))).toBe('00000000  41                                                |A|');
    // On a phone the lines are as wide as a phone.
    columns = 40;
    const narrow = (await run('hexdump build/boot.bin')).split('\n');
    expect(narrow[0]).toBe('0000 fa 31 c0 8e d8 8e c0 8e |.1......|');
    expect(narrow.slice(-3)).toEqual(['*', '01f8 00 00 00 00 00 00 55 aa |......U.|', '0200']);
    const help = (await run('help')).split('\n');
    expect(help.slice(0, 4)).toEqual(['pyxforge build', '  assemble the project', 'pyxforge run', '  boot it in the Machine window; Ctrl+C stops it']);
    expect(help.filter((l) => / {3}/.test(l))).toEqual([]);
  });
});

describe('files and words', () => {
  it('the usual commands do the usual things', async () => {
    expect(await run('pwd')).toBe(HOME);
    expect(await run('ls')).toBe('boot.asm  pyxforge.toml');
    expect(await run('echo hello > a.txt', 'echo "two  words" >> a.txt', 'cat a.txt')).toBe('hello\ntwo  words');
    expect(await run('cp a.txt b.txt', 'mv a.txt c.txt', 'ls *.txt')).toBe('b.txt  c.txt');
    expect(await run('rm b.txt c.txt', 'touch x', 'ls')).toBe('boot.asm  pyxforge.toml  x');
    expect(await run('rm x', 'pyxforge build', 'cd build', 'ls -l')).toBe('    512  boot.bin\n   3098  boot.lst'.replace('3098', String(read('boot.lst').length).padStart(4)));
    expect(shell.prompt).toBe('boot-sector/build> ');
    expect(await run('cat ../pyxforge.toml')).toBe(read('pyxforge.toml').trimEnd());
    expect(await run('cat boot.bin')).toBe('cat: boot.bin is not a text. Try hexdump boot.bin');
    expect(await run('cd', 'pwd')).toBe(HOME);
    expect(await run('hexdump build/boot.bin > dump.txt', 'cat dump.txt')).toContain('55 aa');
    expect((await run('history')).split('\n').pop()).toMatch(/^ +\d+ {2}history$/);
    expect(await run('clear')).toBe('');
    await run('edit pyxforge.toml', 'edit new.asm');
    expect(opened).toEqual([`${HOME}/pyxforge.toml`, `${HOME}/new.asm`]);
  });
  it('an unknown command says so, and its status is 127', async () => {
    expect(await run('make')).toBe('make: command not found');
    expect(shell.status).toBe(127);
    expect(await run('make', 'echo $?')).toBe('127');
    expect(await run('cat nothing')).toBe('cat: nothing: no such file or directory');
    expect(await run('cat nothing && echo yes || echo no')).toBe('cat: nothing: no such file or directory\nno');
    expect(await run('pwd; pwd')).toBe(`${HOME}\n${HOME}`);
  });
  it('strange lines do no harm', async () => {
    for (const l of ['>', '> >', '"', "echo 'a", '&& ls', 'ls |', 'ls | cat', 'echo >', 'a & b', '$', '$?', ';;', 'cat < x', 'ls *', 'rm -rf /', 'rm -r .', 'cd /../..', 'break ()', 'step -1', 'pyxforge build -C', 'echo > build', 'cp boot.asm /no/where', '\u0000', 'pyxforge inspect', 'pyxforge run --debug x', '#', 'break .next']) await expect(shell.run(l), l).resolves.toBeUndefined();
    await run('cd /boot-sector');
    expect(files.is(`${HOME}/boot.asm`)).toBe('file');
  });
  it('completes commands, the parts of pyxforge, files and labels', async () => {
    const at = (l: string) => shell.complete(l, l.length).all;
    expect(at('pyx')).toEqual(['pyxforge ']);
    expect(at('pyxforge b')).toEqual(['build ']);
    expect(at('cat b')).toEqual(['boot.asm ']);
    expect(at('pyxforge run --d')).toEqual(['--debug ']);
    await run('pyxforge build');
    expect(at('cat b')).toEqual(['boot.asm ', 'build/']);
    expect(shell.complete('hexdump build/b', 15)).toEqual({ from: 8, all: ['build/boot.bin ', 'build/boot.lst '] });
    expect(at('cd b')).toEqual(['build/']);
    expect(at('break h')).toEqual(['halt ']);
    expect(at('ls && pw')).toEqual(['pwd ']);
  });
});
