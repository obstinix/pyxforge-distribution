---
title: Getting started
summary: Make a boot sector, build it, boot it in QEMU and stop at its first instruction.
---
This takes you from an empty window to a 512-byte program running on a virtual PC.

## 1. Start PyxForge

The setup wizard looks for compilers, QEMU and GDB, and offers to install what is missing. You can skip it and come back later. The boot sector needs NASM and QEMU, and GDB for the last step.

## 2. Make a project

On the Welcome page choose **New Project…** and pick the boot sector. It builds as it is. **Open Folder…** opens a project you already have.

If you used the Windows installer, the `boot-sector` example is also in `Documents\PyxForge Projects`.

Opening a project runs nothing from it. Builds, hooks and language servers that can run its code wait until you trust the folder.

## 3. Build it

Press `Ctrl+Shift+B`. PyxForge runs the build profile in `pyxforge.toml`:

```toml
[project]
name = "boot"

[profiles.boot]
tool = "nasm"
args = ["-f", "bin", "boot.asm", "-o", "boot.bin"]

[qemu]
boot_image = "boot.bin"
```

Errors are listed in Problems and marked in the editor. [Configuration](/docs/configuration) lists every setting.

## 4. Boot it

Press `Ctrl+Shift+R`. QEMU starts with your image, and what the program writes to the serial port appears in PyxForge. `Ctrl+Shift+F2` stops the machine.

## 5. Step through it

Press `Ctrl+Shift+D`. The machine starts paused. Registers, flags, memory, disassembly and the stack are in the inspector, also for 16-bit code.

| Keys | Action |
|---|---|
| `F9` | Set or clear a breakpoint on this line |
| `Ctrl+Shift+F11` | Step into |
| `Ctrl+Shift+F10` | Step over |
| `Ctrl+Shift+F5` | Continue |

## The same project from a terminal

```sh
pyxforge build
pyxforge run
pyxforge inspect boot.bin
```

`pyxforge inspect` checks the boot signature and shows how many bytes are used. With `--disasm` it adds a real-mode listing.

## Just one file

A single file needs no project. Open it and press `Ctrl+Shift+F9` to run it. This works for C, C++, Go, Rust, Python, JavaScript, TypeScript, Java, shell, PowerShell, Lua, Ruby, Perl, PHP and assembly, when the language's own tools are installed.
