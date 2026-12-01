// The interactive terminal's material. Everything printed as PyxForge output here was recorded
// from pyxforge 3.1.0-beta.1 on Windows 11 for the repository's examples/boot-sector (user
// folders shortened); the files are the example's real files. Lines the demonstration adds on
// its own start with "demo:" so nobody mistakes them for the program.
import { BOOT_BIN, hex } from './bootbin';

export const VERSION_LINE = 'pyxforge 3.1.0-beta.1 (go1.27.4, Fyne v2.8.2, windows/amd64, df640b6b8ce2)';

export const HELP = `PyxForge 3.1.0-beta.1: a native development environment with its own editor, language servers and an integrated terminal.

Usage:
  pyxforge [folder|file]       open the desktop app (no workspace by default)
  pyxforge <command> [options]

Commands:
  open [folder|file]                                               Open the desktop app with an optional folder or file (the default)
  build [profile...] [--list] [--json] [-C folder]                 Run build profiles from pyxforge.toml, dependencies first (default: the profiles nothing depends on)
  run [--debug] [--no-build] [-C folder]                           Build, then boot the project in QEMU and print its serial output (--debug waits for GDB)
  inspect file [--disasm] [--arch i8086] [--base 0x7c00] [--json]  Describe a binary: boot sector checks and hex for raw images, headers, sections and symbols for ELF
  info [folder] [--json]                                           Show the project, configuration file and Git checkout a folder belongs to
  doctor [--json] [--commands]                                     Check the tools PyxForge drives and how to install missing ones (--commands prints the install commands, to review and run yourself)
  toolchains [list|install|uninstall|verify] [id] [--json]         List, install, repair or remove the toolchains PyxForge manages, such as GCC, GDB, NASM and Git on Windows (install uses the network)
  clean                                                            Remove programs Run Current File compiled, the saved layout of workspaces whose folders are gone, and older versions' editor configurations
  version [--json]                                                 Print the PyxForge version and how it was built
  update [--download]                                              Check GitHub Releases for a newer PyxForge; --download fetches its installer or package and checks its SHA-256 (uses the network; runs nothing)
  help [command]                                                   Show help for PyxForge or one command

A folder named like a command opens with 'pyxforge open <folder>'.
Exit status: 0 success, 1 a problem was found, 2 the command line was wrong.`;

export const TOML = `# A 512-byte BIOS boot sector: the smallest program PyxForge can build, run and debug.
[project]
name = "boot-sector"
description = "Prints a line on the screen and the serial port, then halts"

[profiles.boot]
tool = "nasm"
description = "Assemble the boot sector as a flat binary"
args = ["-f", "bin", "-l", "build/boot.lst", "boot.asm", "-o", "build/boot.bin"]

[qemu]
executable = "qemu-system-x86_64"
machine = "pc"
memory = "16M"
boot_image = "build/boot.bin"
extra_args = ["-serial", "stdio", "-display", "none"]

[qemu.debug]
enabled = true
gdb_port = 1234

[gdb]
executable = "gdb"
architecture = "i8086"`;

export const ASM = `; boot.asm: a BIOS boot sector. The BIOS loads these 512 bytes at 0x7c00 and jumps here in
; 16-bit real mode. It prints a line through the BIOS (the screen) and COM1 (QEMU's
; -serial stdio), then halts. Build: pyxforge build. Break at 0x7c00 to step through it.
bits 16
org 0x7c00

start:
    cli
    xor ax, ax              ; flat segments: data and stack in the first 64 KiB
    mov ds, ax
    mov es, ax
    mov ss, ax
    mov sp, 0x7c00          ; the stack grows down from just below this code
    sti

    mov si, message
.next:
    lodsb                   ; al = [ds:si], si += 1
    test al, al
    jz halt
    mov ah, 0x0e            ; BIOS teletype output
    int 0x10
    call serial_put
    jmp .next

; serial_put writes al to COM1 once its transmit buffer is empty.
serial_put:
    push ax
    mov dx, 0x3fd           ; line status register
.wait:
    in al, dx
    test al, 0x20           ; transmitter holding register empty?
    jz .wait
    pop ax
    mov dx, 0x3f8           ; data register
    out dx, al
    ret

halt:
    cli
    hlt
    jmp halt

message: db "PyxForge boot sector OK", 13, 10, 0

    times 510 - ($ - $$) db 0
    dw 0xaa55               ; boot signature: the BIOS boots only sectors that end with it`;

export const BUILD_OUT = `Building boot-sector: boot

==> boot: nasm -f bin -l build/boot.lst boot.asm -o build/boot.bin
ok     boot (40ms)

Build succeeded: 0 errors, 0 warnings.`;

/** pyxforge inspect's own layout: the checks it printed, then the bytes, from the real image. */
export function inspectOut(): string {
  const row = (off: number) => {
    const bytes = Array.from(BOOT_BIN.slice(off, off + 16));
    const h = bytes.map((b) => hex(b).toLowerCase());
    const ascii = bytes.map((b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '.')).join('');
    return `${off.toString(16).padStart(8, '0')}  ${h.slice(0, 8).join(' ')}  ${h.slice(8).join(' ')}  |${ascii}|`;
  };
  return [
    'Boot sector: 512 bytes, signature 55 aa at 510: a BIOS boots it.',
    "Code and data use 74 of the sector's 510 bytes; 436 are free.",
    '',
    'Sector map (detected regions match a known layout; the bytes could match it by chance)',
    '  000-049   74 B  unclassified Code and data',
    '  04a-1fd  436 B  known        Zero padding (436 bytes free)',
    '  1fe-1ff    2 B  known        Boot signature',
    '',
    ...[0, 16, 32, 48, 64].map(row),
    '*',
    row(0x1f0),
  ].join('\n');
}

export const RUN_OUT = `QEMU: -machine pc -m 16M -drive format=raw,file=build\\boot.bin -serial stdio -display none
Ctrl+C stops QEMU.
PyxForge boot sector OK`;

// Recorded on one Windows 11 machine; install folders omitted.
export const DOCTOR_OUT = `PyxForge 3.1.0-beta.1 on windows/amd64

Build
  ok       NASM                                   3.01
  ok       C compiler                             16.2.0
  ok       Linker                                 2.47.20260726
  ok       Make (optional)                        4.4.1

Run
  ok       QEMU (x86-64)                          11.1.0
  ok       qemu-img (machine snapshots) (optional) 11.1.0

Language servers
  ok       clangd (C, C++) (optional)             23.1.1
  missing  pyright (Python) (optional)            install: npm install -g pyright (needs Node.js), or pip install basedpyright

(Recorded on one machine; where each tool was found is omitted. Your list is your own.)`;
