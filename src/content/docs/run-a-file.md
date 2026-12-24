---
title: Running a single file
summary: Run the file you are looking at, without a project, in the way its language runs a program.
packages: runfile
---
{{key:run.file}} saves the file in the editor and runs it, the way its language runs a program. No `pyxforge.toml` is needed.

- A language that compiles is compiled first, in the Build panel, so its errors reach Problems.
- The program runs in a terminal session of its own, where it can read what you type. **Restart** runs it again.
- Compiled programs go to PyxForge's cache, never into your folder.

## What runs

{{runfile}}

An HTML file opens in the browser. A NASM file runs if it is a boot sector, with `org 0x7c00` or the `0xaa55` signature: it is assembled and booted in QEMU. Any other assembly file needs a [project](/docs/building) that names its format and its linker.

## Several source files

For C and C++, the other sources in the same folder are compiled along, except those that have a `main` of their own. So `main.c` with `list.c` builds as one program, and a folder of separate exercises builds only the open one.

A Go file runs with `go run`, and a Rust file inside a crate with `cargo run`. A Java file may be in a package; PyxForge finds its source root from the `package` line.

## Debugging the same file

{{cmd:run.debugFile}} starts it under its debugger instead. See [Debugging programs](/docs/debugging-programs).

## Cleaning up

`pyxforge clean` deletes the compiled programs.
