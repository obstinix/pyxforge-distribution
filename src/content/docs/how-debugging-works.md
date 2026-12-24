---
title: How debugging works
summary: GDB through its machine interface, QEMU through QMP, and addresses from a listing.
packages: gdb, qemu, listing
---
{{diagram:debugging}}

## GDB, driven by program

PyxForge starts GDB with its machine interface, GDB/MI, and speaks to it over pipes. Commands go in, and records come out: the program stopped, for this reason, at this line. At each stop it reads the stack and the variables, or the registers and memory, and fills the panels.

A program on your computer gets a terminal of its own, so what it prints is not mixed with what GDB says.

## A guest

For a guest, QEMU offers a *stub*: a port that speaks GDB's remote protocol. PyxForge starts QEMU paused, with the stub on `[qemu.debug] gdb_port`, open to this computer only, and tells GDB to connect. A boot image is then run to `0x7c00`, past the BIOS.

QEMU itself is steered over a second channel, QMP. That is how the machine is paused, reset, saved and restored, with or without a debugger.

GDB takes a breakpoint in a guest only while it is stopped. When you set one in a running machine, PyxForge pauses it for that moment.

## Lines in a flat binary

A boot sector assembled with `-f bin` holds nothing but its code: no names, no lines. GDB cannot say where line 19 is.

NASM can. With `-l build/boot.lst` it writes a listing with the offset of every line. PyxForge adds the address the sector is loaded at, sets breakpoints there, and turns the current address back into a line to mark in the editor.

## 16-bit code

QEMU's x86-64 stub always describes the registers of a 64-bit processor, so GDB decodes real-mode code wrongly. PyxForge decodes x86 itself, for the mode the processor is in.

## Editing and debugging at once

Breakpoints belong to the editor and follow the text as you change it. Each session is given the ones that belong to its program, and changes are passed on while it runs.
