---
title: Debugging a guest in QEMU
summary: Stop a boot sector or a kernel anywhere, and read its registers, memory, code and stack.
packages: gdb, qemu, listing, snapshot
---
{{shot:stopped | A boot sector stopped at a breakpoint: its disassembly on the left, the source in the middle, registers and the map of the sector on the right, and the serial port below | Stopped in the middle of a word}}

## Start

{{key:run.debug}} builds, starts QEMU paused, and connects GDB. A `boot_image` stops at `0x7c00`, where a BIOS hands over. Then:

| Keys | What they do |
|---|---|
| {{key:debug.continue}} | Run until a breakpoint |
| {{key:debug.stepInstruction}} | One instruction, into calls |
| {{key:debug.nextInstruction}} | One instruction, over calls |
| {{key:run.stop}} | Stop the machine |

In a guest these step by instruction. In [a program on your computer](/docs/debugging-programs) they step by source line.

## Breakpoints

Click in the gutter or press `F9`. For a kernel with debug information, GDB knows the line's address. For a flat binary, which has none, PyxForge finds it in NASM's listing: add `-l build/boot.lst` to the arguments, as the example does.

{{cmd:debug.breakpoint}} takes anything GDB does: `*0x7c00`, `kmain`, `trap.c:41`. You can add and clear breakpoints while the guest runs; PyxForge pauses it for that moment.

## What you can see

**Registers.** General, segment and control registers, and the flags by name. Those the last step changed are marked. Click a value to copy it.

**Memory.** Bytes from any address, following the stack if you like. Search for bytes such as `55 aa` or for text in quotes. The value under the cursor is shown as an integer and a float of every size.

**Disassembly.** The code around the current instruction, decoded for the mode the processor is in: 16-bit real mode, 32 or 64 bits. {{cmd:inspector.disassembleAs}} overrides that.

{{shot:disasm | The Disassembly panel with 16-bit instructions from 0x7c00, the current one marked | Real-mode code}}

**Call stack.** The calls that led here. **Boot-sector map** colours the 512 bytes by what they are. **Image bytes** shows the file as it was built.

**GDB.** A session in the terminal with GDB's own output, which takes its commands once **Send input** is on.

## 16-bit code

GDB reads the guest through QEMU's x86-64 register layout and prints 16-bit code as if it were 32-bit. PyxForge's own decoder does not, so trust the Disassembly panel over GDB's `x/i`.

## The architecture

`[gdb] architecture` says what the guest runs. It is one of:

{{architectures}}

A guest that starts in real mode and switches to long mode begins as `i8086`. For ARM, set the QEMU executable to `qemu-system-arm` and GDB's to `gdb-multiarch`.

## Compare two moments

{{cmd:snapshot.capture}} records registers, flags, code, stack and memory of the paused machine under a name. {{cmd:snapshot.compare}} shows what differs between two of them, or between one and now. PyxForge keeps the newest 50 for each folder.

## By hand

`pyxforge run --debug` starts the machine paused, for a debugger of your own. Connect first and set the architecture after, because GDB refuses it the other way round:

```sh
gdb -ex "target remote localhost:1234" -ex "set architecture i8086"
```

The debugging port is open to this computer only.
