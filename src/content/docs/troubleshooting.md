---
title: Troubleshooting
summary: What goes wrong most often, and what to do about it.
---
## Installing and starting

| What you see | What to do |
|---|---|
| *Windows protected your PC* | The installer is not code-signed yet. Check its [SHA-256](/download), then **More info**, **Run anyway** |
| The window does not open, or closes at once | There is no OpenGL 2.1 driver, as in many virtual machines. Install the graphics vendor's driver, or put Mesa's `opengl32.dll` beside `PyxForge.exe`. `pyxforge.com` in a terminal still works and prints errors |
| `pyxforge` in a terminal prints nothing | You started `PyxForge.exe`, which has no console. Use `pyxforge.com`, or type `pyxforge` with the install folder on `PATH` |
| The window does not open on Linux | Install Mesa (`libgl1-mesa-dri`). Under WSL, use WSLg |

## Tools

| What you see | What to do |
|---|---|
| Doctor says a tool is missing, but it is installed | It is not on `PATH` or in its usual folder. **Choose…** in Doctor and pick its program |
| A path chosen in Doctor stopped working | The program moved. **Use default** finds it again |
| *qemu-system-x86_64 is not installed* | Install QEMU from the [dependency manager](/docs/toolchains) or yourself. `C:\Program Files\qemu` is found without `PATH` |
| No completion or problems in a file | Its [language server](/docs/language-servers) is not installed, or the folder is not [trusted](/docs/trust) |

## Building

| What you see | What to do |
|---|---|
| `*.c` or `&&` in `args` does nothing | Arguments are not read by a shell. Call `make` or a script |
| An error has no file | It came from the linker or the tool itself. Select it to see the Build output |
| *no pyxforge.toml in … or its parents* | You are outside a project. Open its folder, or use `-C` with it |

## Running and debugging

| What you see | What to do |
|---|---|
| The GDB port is in use | Another QEMU has it. Stop that one, or set another `gdb_port` under `[qemu.debug]` |
| *no block device can store vmstate* | Saved states need `snapshots = true` under `[qemu]`, and `qemu-img` |
| A breakpoint in a boot sector is not set | Add `-l build/boot.lst` to NASM's arguments, so that lines have addresses |
| GDB shows 16-bit code as 32-bit | Use the [Disassembly panel](/docs/debugging-qemu#16-bit-code) |
| A Rust program cannot be debugged | It was built for the MSVC target. Use the GNU one |

## Files

| What you see | What to do |
|---|---|
| A file opens as bytes | It is binary, or neither UTF-8 nor UTF-16 with a byte-order mark. **Open as text (read-only)** shows it anyway |
| No colours in a large file | It is above the [large-file limit](/docs/settings#files-and-explorer) |

## Reporting a problem

[Open an issue](https://github.com/obstinix/PyxForge/issues/new/choose) with what `pyxforge version` prints, what you did, and what happened. After a crash, the newest file in the [logs folder](/docs/files) helps a lot. Read it first: it can contain the names of your folders.
