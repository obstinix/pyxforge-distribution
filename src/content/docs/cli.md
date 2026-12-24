---
title: The command line
summary: Every pyxforge command, with its options, exit status, and what it really prints.
packages: cli, cmd/pyxforge
---
`pyxforge` is the same program as the desktop app. On Windows, run `pyxforge.com`, or type `pyxforge` with the [install folder on your PATH](/docs/installation#use-it-from-any-terminal). With no command, or with a folder, it opens the app.

{{cli}}

The output on this page was recorded from the released program on Windows, for the boot-sector example unless it says otherwise. A folder that has the name of a command opens with `pyxforge open <folder>`.

## Exit status

{{exit}}

## pyxforge open

{{help:open}}

Opens the desktop app, on a folder or a file. A folder that does not exist is an error:

{{run:unknown}}

## pyxforge build

{{help:build}}

Runs build steps from [pyxforge.toml](/docs/pyxforge-toml), those they depend on first. Without a name it builds the steps nothing else depends on.

{{run:build}}

{{run:build-list}}

A build that fails ends with status 1. A name that does not exist is a mistake in the command line, so status 2:

{{run:bad-profile}}

Outside a project:

{{run:no-project}}

`--json` is described under [JSON output](/docs/json-output#build).

## pyxforge run

{{help:run}}

Builds, starts QEMU as `[qemu]` says, and prints the guest's serial port. It runs until you press `Ctrl+C` or the guest powers off.

{{run:run}}

With `--debug` the machine starts paused, with GDB's stub on the port from `[qemu.debug]`. [Connecting by hand](/docs/debugging-qemu#by-hand) shows how.

Without a `[qemu]` table there is nothing to boot:

{{run:run-no-qemu}}

## pyxforge inspect

{{help:inspect}}

Describes a raw boot image or an ELF file.

{{run:inspect}}

`--disasm` adds the code, decoded for `--arch` and as if loaded at `--base`. The end of that output, for the same file:

{{run:inspect-disasm}}

Other kinds of file are named, with their first bytes:

{{run:hello-inspect}}

## pyxforge info

{{help:info}}

Shows which project a folder belongs to and what its file says. It looks in the folders above, too. Keys that PyxForge does not know are listed as warnings.

{{run:info}}

## pyxforge doctor

{{help:doctor}}

Checks for every tool PyxForge can use. The status is 1 when one that is not optional is missing.

{{run:doctor}}

`--commands` prints how to install the missing ones. PyxForge does not run these for you.

{{run:doctor-commands}}

## pyxforge toolchains

{{help:toolchains}}

Lists, installs, checks and removes [the toolchains PyxForge manages](/docs/toolchains). `install` uses the network.

{{run:toolchains}}

{{run:toolchains-verify}}

## pyxforge clean

{{help:clean}}

{{run:clean}}

## pyxforge version

{{help:version}}

{{run:version}}

## pyxforge update

{{help:update}}

Asks GitHub for the newest release. With `--download` it also fetches the installer and checks its SHA-256. It runs nothing.

## pyxforge help

{{help:help}}
