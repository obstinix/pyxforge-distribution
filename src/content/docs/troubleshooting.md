---
title: Troubleshooting
summary: Common problems, their causes and what to do.
---
Start with `pyxforge doctor`, or **Tools: Doctor…** in the command palette. It shows which tools were found and where.

## Installing and starting

### SmartScreen stops the installer

The installer is not code-signed yet. [Check its SHA-256](/docs/installation#check-the-file), then choose **More info** and **Run anyway**.

### The window does not open on Windows, or closes at once

The graphics driver has no OpenGL 2.1. This is typical of virtual machines and some remote sessions. Install the GPU vendor's driver, or put Mesa's `opengl32.dll` from [mesa-dist-win](https://github.com/pal1000/mesa-dist-win) beside `PyxForge.exe`. The command line, `pyxforge.com`, still works and prints errors.

### The window does not open on Linux

OpenGL is missing. Install Mesa (`libgl1-mesa-dri`). Under WSL, use WSLg.

### `pyxforge` in a terminal does nothing

`PyxForge.exe` has no console. Run `pyxforge.com`, or put the install folder on your `PATH` and type `pyxforge`.

## Tools

### A tool is installed, but Doctor says it is missing

It is not on your `PATH` and not in its usual folder. Press **Choose…** in Doctor and pick the program.

### A path chosen in Doctor stopped working

The program moved or was uninstalled. **Use Default** goes back to finding it automatically.

### "qemu-system-x86_64 is not installed"

Install QEMU from **Run › Dependency Manager…**, or with its own installer. PyxForge finds it in `C:\Program Files\qemu` even when it is not on your `PATH`.

## Editing

### No completion or diagnostics in a file

The language server for that file type is not installed. Doctor lists the servers and how to get them. Editing works without one.

### A file does not open in the editor

It is a binary file, or its text is neither UTF-8 nor UTF-16 with a byte-order mark. It opens in a tab of its own, with **Open as Text (Read-Only)**.

## Building and debugging

### A build error has no file

Messages from the linker or from a tool, without a source line, are listed under the tool's name. Select one to see the build output.

### The GDB port is in use

Another QEMU holds the port, 1234 by default. Stop it, or set another `gdb_port` under `[qemu.debug]` in [`pyxforge.toml`](/docs/configuration#the-debugger).

### GDB shows 16-bit code as 32-bit

GDB uses QEMU's x86-64 register layout. The Disasm tab and `pyxforge inspect --disasm` decode real mode correctly.

### "no block device can store vmstate"

Saving machine states needs `snapshots = true` under `[qemu]`, and `qemu-img`.

## Still stuck

[Open an issue](https://github.com/obstinix/PyxForge/issues/new/choose) and include the output of `pyxforge version` and `pyxforge doctor`. Report security problems privately, as the [security policy](https://github.com/obstinix/PyxForge/blob/main/SECURITY.md) describes.
