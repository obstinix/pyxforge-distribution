---
title: Requirements
summary: The system PyxForge runs on, and the tools it uses for building, booting and debugging.
---
## System

| | |
|---|---|
| Windows | 64-bit Windows 10 version 1809 or later, or Windows 11 |
| Linux | x86-64. Tested on Ubuntu 24.04; built from source |
| Graphics | A driver with OpenGL 2.1, which any GPU driver from the last decade has |
| macOS | Not supported |

Some virtual machines and remote sessions only offer OpenGL 1.1. [Troubleshooting](/docs/troubleshooting) explains what to do there.

## Tools

Each tool turns on one part of PyxForge. If one is missing, PyxForge says so when you use that part.

| Tool | Needed for |
|---|---|
| NASM, GCC or Clang, a linker, Make | Building what your `pyxforge.toml` names |
| QEMU | Run and Debug in a virtual machine |
| `qemu-img` | Saved machine states |
| GDB, or `gdb-multiarch` for ARM | Debugging |
| Git | The Git tab. Included in the Windows installer |
| A language server, such as clangd, gopls or rust-analyzer | Completion, diagnostics, definitions and rename |
| Python, Node.js, Go, Rust, a JDK and others | Running a single file in that language |

## Get the tools on Windows

On the first start, PyxForge offers to install the build tools that are missing. Later you find them under **Run › Dependency Manager…**. The same works from a terminal:

```powershell
pyxforge toolchains                          # what can be installed, and what is
pyxforge toolchains install mingw-toolchain  # GCC and G++, GDB, NASM, binutils, make
pyxforge toolchains install qemu             # QEMU; Windows asks for approval
pyxforge toolchains verify mingw-toolchain   # check an install
```

Each download is pinned to a version and checked against its published SHA-256 before it is unpacked. The tools go into PyxForge's own folder, without touching your `PATH` or your own installations.

QEMU's installer needs administrator rights, so Windows asks you to approve it. A QEMU you installed yourself is used as it is.

## Get the tools on Ubuntu or Debian

```sh
sudo apt-get install nasm gcc binutils make clangd git \
  qemu-system-x86 qemu-utils gdb gdb-multiarch
```

## See what was found

```sh
pyxforge doctor             # which tools were found, and where
pyxforge doctor --commands  # the commands that install the rest
```

In the app, open the command palette with `Ctrl+Shift+P` and choose **Tools: Doctor…**. There you can also pick a program by hand.

PyxForge looks for a tool in this order: the path you chose in Doctor, a copy shipped with PyxForge, a toolchain it installed, your `PATH`, then the folder the tool's own installer uses.
