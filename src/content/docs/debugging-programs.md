---
title: Debugging C, C++ and Rust
summary: Breakpoints, stepping, the call stack, variables and watches, for programs on your computer.
packages: gdb, runfile
---
{{shot:program | A C program paused inside a function. The Debugger panel shows the call stack and Variables shows a structure with its fields | A program paused in its loop}}

## Start

1. Open the source file and set a breakpoint with `F9`, or a click in the gutter.
2. Run {{cmd:run.debugFile}} from the palette or the Run menu.

The file is compiled with debug information and started under GDB. It stops at your first breakpoint, or at `main` when there is none. The program has a terminal session to itself, so its input and output do not mix with the debugger's.

## While it is paused

| Keys | What they do |
|---|---|
| {{key:debug.continue}} | Run on |
| {{key:debug.nextInstruction}} | Step over, by source line |
| {{key:debug.stepInstruction}} | Step into |
| {{key:debug.stepOut}} | Run to the end of this function |

- **Debugger** shows the call stack. Choose a caller to see its line and its variables. The field under it takes any GDB command.
- **Variables** shows arguments and locals. Structures, arrays and pointers open; what changed since the last stop is marked.
- **Watch** evaluates expressions at every stop.
- **Breakpoints** lists them all. You can set and clear them while the program runs.

{{cmd:debug.pause}} stops a running program, {{cmd:debug.restart}} builds it and starts again.

## Rust

Programs built for the GNU target work. Programs built for the MSVC target cannot be debugged, because GDB does not read their debug information. On Windows, `rustup default stable-x86_64-pc-windows-gnu` selects the GNU one.

## Other languages

Python, JavaScript, Go and Java are debugged at their own debugger's command line, in the terminal: `pdb`, `node inspect`, Delve and `jdb`. Your breakpoints are handed over, and the program runs to the first of them. The Debugger and Variables panels stay empty for these.

{{cmd:run.debugFileTerminal}} gives you GDB's own prompt for C, C++ and Rust, too.

## A kernel or a boot sector

That is a guest, not a program on your computer: see [Debugging a guest in QEMU](/docs/debugging-qemu).
