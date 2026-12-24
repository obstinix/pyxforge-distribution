---
title: pyxforge.toml
summary: Every setting of a project, with its type, default and an example.
packages: config
---
One file at the root of a project says how to build, boot and debug it. PyxForge finds it from any folder inside the project; `pyxforge info` shows which one is in use. The format is [TOML](https://toml.io).

## A whole file

```toml
[project]
name = "pyxos"
description = "A teaching kernel"

[profiles.bootloader]
tool = "nasm"
args = ["-f", "bin", "-l", "../build/boot.lst", "boot.asm", "-o", "../build/boot.bin"]
source_dir = "boot"

[profiles.kernel]
tool = "make"
args = ["all"]
depends_on = ["bootloader"]
env = { CC = "x86_64-elf-gcc" }

[qemu]
memory = "128M"
boot_image = "build/disk.img"
extra_args = ["-serial", "stdio"]
snapshots = true

[qemu.debug]
gdb_port = 1234

[gdb]
architecture = "i386:x86-64"

[notes]
dir = "notes"
```

Only `[project] name` is always needed, and `tool` in each profile.

## [project]

{{config:[project]}}

## [profiles.<name>]

One table for each build step. The name is yours, and is what `pyxforge build <name>` takes.

{{config:[profiles.<name>]}}

The `-I` and `-i` folders in `args` also tell the [project graph](/docs/project-graph) where to look for included files.

## [profiles.<name>.gdb]

{{config:[profiles.<name>.gdb]}}

## [qemu]

{{config:[qemu]}}

One of `boot_image` and `kernel` is needed. `snapshots` works with `boot_image` only, and needs `qemu-img`.

## [qemu.debug]

{{config:[qemu.debug]}}

## [gdb]

{{config:[gdb]}}

The architecture is one of:

{{architectures}}

## [notes]

{{config:[notes]}}

## When something is wrong

`pyxforge info` and `pyxforge build` end with status 1 and say why. A key PyxForge does not know is ignored, and `pyxforge info` lists it as a warning, which is how to find a misspelt one.

| Rule | Message |
|---|---|
| The name is empty | `project.name must not be empty` |
| `depends_on` names no profile | `Profile 'kernel' depends on 'boot', which does not exist` |
| Profiles depend on each other in a circle | `Circular dependency detected involving 'kernel'` |
| `[qemu]` has nothing to boot | `Either qemu.boot_image or qemu.kernel must be specified inside [qemu]` |
| `boot_image` is there but empty | `qemu.boot_image must not be empty if configured` |
| The architecture is unknown | `gdb.architecture 'arm64' is invalid. Valid values: i8086, i386, i386:x86-64, auto, arm` |

`source_dir`, `output_dir` and `[notes] dir` have to stay inside the project, also after symbolic links are followed.

Projects made with PyxForge 2 open as they are.
