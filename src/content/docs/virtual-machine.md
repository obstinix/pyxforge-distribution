---
title: The virtual machine
summary: Booting an image or a kernel in QEMU, its serial port, the monitor, and saved states.
packages: qemu, config
---
## Set up a machine

A project boots when its `pyxforge.toml` has a `[qemu]` table. {{cmd:machine.setup}} asks what to boot and with which emulator, checks the answers as you type, and writes the table for you. In a file that already has one it changes only those settings; comments and everything else stay.

```toml
[qemu]
executable = "qemu-system-x86_64"
memory = "128M"
kernel = "build/kernel.elf"
extra_args = ["-serial", "mon:stdio"]
```

Name either a `boot_image`, a raw disk image, or a `kernel` that QEMU loads itself. [Every key](/docs/pyxforge-toml#qemu) has a description.

## Run

{{key:run.run}} builds and starts the machine, and {{key:run.stop}} stops it. A machine also ends when PyxForge does, so none is left running.

{{shot:tour-boot | A guest running, with the output of its serial port in the terminal | The guest's serial port}}

The guest's serial port is a session in the terminal. It is read-only until you switch on **Send input**; then what you type goes to the guest.

## The Machine panel

It shows what boots and how, has buttons to pause, reset and stop, and a field for QEMU's monitor. Type a command such as `info registers` or `info mem` and the answer appears above it. {{cmd:qemu.monitor}} asks for one from anywhere.

## Faster guests

QEMU emulates every instruction unless told otherwise. That works everywhere and steps exactly under GDB. In [Settings, Machine](/docs/settings#machine), choose **Windows Hypervisor Platform** (or KVM on Linux) to run the guest on the processor. It is much faster, but breakpoints and stepping can be less exact. A project that sets `-accel` itself keeps its own choice.

The same page can switch QEMU's window off, for guests that only use the serial port.

## Saved states

Set `snapshots = true` under `[qemu]`, and PyxForge can save the whole machine and bring it back: memory, registers and disk.

- {{cmd:machine.save}}, {{cmd:machine.restore}} and {{cmd:machine.delete}} are in the palette and in the Snapshots panel.
- The guest's disk writes go to an overlay in PyxForge's cache. Your image stays as the build left it.
- At most ten states are kept, because each holds the guest's memory.
- When the image changes, states made from the old one no longer apply, and PyxForge starts a new overlay.
- This needs `qemu-img`, and `boot_image` rather than `kernel`.

A *diagnostic* snapshot is something else: it records registers and memory of a paused machine so that you can [compare two moments](/docs/debugging-qemu#compare-two-moments). It cannot be restored.

## From the command line

{{run:run}}

`pyxforge run --debug` starts the machine paused and waits for a debugger. `--no-build` skips the build.
