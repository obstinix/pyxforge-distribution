---
title: Languages and architectures
summary: What is highlighted, completed, run, debugged and booted.
packages: syntax, lsp, runfile
---
## Highlighting

{{count:highlighted}} languages and formats, built in. Nothing has to be installed.

## Completion, definitions and problems

Through language servers, which you install:

{{servers}}

## Running a single file

{{runfile}}

## Debugging

| Language | With | Where |
|---|---|---|
| C, C++, Rust | GDB | In the window: call stack, variables, watches |
| C, C++, assembly in a guest | GDB and QEMU | In the window: registers, memory, disassembly |
| Python | pdb | At its prompt, in the terminal |
| JavaScript | node inspect | At its prompt, in the terminal |
| Go | Delve | At its prompt, in the terminal |
| Java | jdb | At its prompt, in the terminal |

Rust has to be built for the GNU target. See [Known limits](/docs/known-limits).

## Errors in a build

GCC, Clang, NASM, `ld`, MSVC, MSBuild, rustc and Cargo, in their text forms; GCC's JSON, Cargo's JSON, and SARIF from anything that writes it.

## Machines and architectures

PyxForge starts the QEMU you name in `[qemu] executable`. It knows and checks for `qemu-system-x86_64`, `qemu-system-i386` and `qemu-system-arm`.

GDB can be told one of these architectures:

{{architectures}}

The disassembler of the window and of `pyxforge inspect` decodes x86 in 16, 32 and 64 bits.
