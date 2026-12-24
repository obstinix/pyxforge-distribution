---
title: "Tutorial: boot your first sector"
summary: Make a boot sector, build it, boot it in QEMU, stop at its first instruction, and read registers and memory.
packages: templates, build, qemu, gdb, listing
---
This takes about fifteen minutes. You need PyxForge, NASM, QEMU and GDB; [the wizard](/docs/first-run) installs the last three.

{{diagram:loop}}

## 1. Make the project

1. Choose {{cmd:file.newProject}} from the File menu or the palette ({{key:view.commands}}).
2. Pick **Boot sector (NASM)**, give it a name, and choose where it goes.

You get two files that matter. `boot.asm` is the program. `pyxforge.toml` says how to build and run it:

```toml
[project]
name = "boot-sector"

[profiles.boot]
tool = "nasm"
args = ["-f", "bin", "-l", "build/boot.lst", "boot.asm", "-o", "build/boot.bin"]

[qemu]
executable = "qemu-system-x86_64"
memory = "16M"
boot_image = "build/boot.bin"
extra_args = ["-serial", "stdio", "-display", "none"]

[qemu.debug]
enabled = true
gdb_port = 1234

[gdb]
executable = "gdb"
architecture = "i8086"
```

A PC's BIOS loads the first 512 bytes of the disk to address `0x7c00` and jumps there, in 16-bit real mode. That is all this program is: 512 bytes that print a line on the screen and on the serial port, and stop.

## 2. Build it

Press {{key:build.run}}. The first time, PyxForge shows the command it is about to run and asks whether you [trust this folder](/docs/trust). It is your own project, so do.

{{shot:build | The Build panel after a successful build: nasm ran and finished without errors | The Build panel}}

The same from a terminal:

{{run:build}}

To see what an error looks like, change `lodsb` to `lodsx` and build again. The line is underlined, and [Problems](/docs/building) lists it. Change it back.

## 3. Look at what you made

Open `build/boot.bin` from the explorer. It opens as bytes, with a map of the sector beside it: code and data at the front, zeros in the middle, and the signature `55 aa` in the last two bytes, without which a BIOS does not boot it.

{{run:inspect}}

## 4. Boot it

Press {{key:run.run}}. PyxForge builds, starts QEMU with the image, and opens the machine's serial port as a session in the terminal.

{{shot:tour-boot | The boot sector running in QEMU. The serial session shows PyxForge boot sector OK | The guest's serial port in the terminal}}

`PyxForge boot sector OK` came out of your 512 bytes. {{key:run.stop}} stops the machine.

## 5. Stop at the first instruction

Press {{key:run.debug}}. This time QEMU starts paused, GDB connects to it, and the machine stops at `0x7c00`, before your first instruction has run. The line it is at is marked in the editor.

Now step with {{key:debug.stepInstruction}}. Each press runs one instruction, and the registers it changed are marked.

{{shot:debug | The boot sector paused at line 19, with registers ax, si and ip marked as changed, and memory from 0x7c00 below | Nine steps in: lodsb has loaded a letter into al and moved si on}}

Step to `lodsb` and once past it. `al`, the low half of `ax`, now holds `50`, which is the letter P. `si` has moved from `7c31` to `7c32`, to the next letter.

## 6. Set a breakpoint

Click in the gutter beside `int 0x10`, or put the cursor there and press `F9`. Then press {{key:debug.continue}}.

The machine runs until it is about to print a letter, and stops. Continue again, and it prints that letter and stops at the next. A flat binary carries no debug information, so PyxForge finds the address of a line in NASM's listing, which is why the build writes `build/boot.lst`.

## 7. Read memory

Open the **Memory** panel and go to `7c31`. There is the message, one byte per letter, ending in a zero. Type `"boot"` in the search field to find text, or `55 aa` to find bytes.

**Disassembly** in the right sidebar shows the instructions around the current one, decoded as 16-bit code. **Call Stack** shows how the program got there once it is inside `serial_put`.

## 8. Change something

Stop the machine, change the text after `message:`, and press {{key:run.run}} again. It is built and booted with your words.

## Where to go from here

- [Debugging a guest in QEMU](/docs/debugging-qemu): everything the debugger shows.
- [The virtual machine](/docs/virtual-machine): saved states, the monitor, faster emulation.
- [pyxforge.toml](/docs/pyxforge-toml): more build steps, a kernel instead of a boot sector.
- You can also step through these same bytes [on the home page](/), without installing anything.
