---
title: Requirements
summary: What PyxForge needs to start, and which extra tools each feature uses.
packages: toolchain, managed
---
## To run PyxForge

| | |
|---|---|
| Windows | 10 version 1809 or later, or 11, 64-bit |
| Linux | x86-64, tested on Ubuntu 24.04, [built from source](/docs/building-from-source) |
| macOS | Not yet. Coming soon. |
| Graphics | A driver with OpenGL 2.1, which any from the last decade has |

Some virtual machines and remote desktops offer only Windows' basic display driver, which stops at OpenGL 1.1. Install the graphics vendor's driver there, or put Mesa's `opengl32.dll` beside `PyxForge.exe`. The command line works without any of this.

The editor, the terminal and Git work on a computer with nothing else installed. Everything below adds one feature each, and PyxForge says what is missing when you use that feature.

## The tools it uses

`pyxforge doctor` and {{cmd:tools.doctor}} check for all of these. On Windows, the [Dependency Manager](/docs/toolchains) can install most of them.

{{tools}}

Language servers and running single files are optional everywhere. For a project, you need what its `pyxforge.toml` names, QEMU to boot it, and GDB to debug it.

## Where a tool is looked for

{{diagram:lookup}}

A path chosen in Doctor is kept for your user account, never in a project. Programs that PyxForge starts also find the bundled and installed tools, after your own on `PATH`. Nothing outside PyxForge changes.
