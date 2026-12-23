---
title: Configuration
summary: Every setting of pyxforge.toml, the one file that describes a project.
---
`pyxforge.toml` sits in the project's root folder. PyxForge finds it from any folder inside the project; `pyxforge info` shows which file is in use.

A project without a `[qemu]` table can be set up from the app: **Set Up Machine…** in the Run menu writes the `[qemu]`, `[qemu.debug]` and `[gdb]` tables and keeps the rest of the file as it was.

## A complete example

```toml
[project]
name = "pyxos"                        # required, not empty
description = "A teaching kernel"     # optional

[profiles.bootloader]                 # one table per build step
tool = "nasm"                         # required: the program to run
args = ["-f", "bin", "boot.asm", "-o", "../build/boot.bin"]
source_dir = "boot"                   # working folder; default "."
output_dir = "build"                  # default "build"
description = "Assemble the boot sector"

[profiles.kernel]
tool = "make"
args = ["all"]
depends_on = ["bootloader"]           # built first; must exist

[profiles.kernel.env]                 # environment for this step
CC = "x86_64-elf-gcc"

[qemu]
executable = "qemu-system-x86_64"     # default
machine = "pc"                        # default
memory = "128M"                       # default
boot_image = "build/boot.bin"         # or: kernel = "build/kernel.elf"
extra_args = ["-serial", "mon:stdio"]
snapshots = false                     # true: machine states can be saved

[qemu.debug]
enabled = true                        # default: start paused for GDB
gdb_port = 1234                       # default

[gdb]
executable = "gdb"                    # default
architecture = "i8086"                # default

[notes]
dir = "notes"                         # default
```

## Build profiles

Each `[profiles.<name>]` table is one build step. `pyxforge build <name>` runs its dependencies first, each once, and stops at the first tool that fails. Without a name it builds the profiles that nothing else depends on.

| Key | Meaning |
|---|---|
| `tool` | The program to run. Required |
| `args` | Its arguments, passed directly and never through a shell |
| `source_dir` | The working folder, relative to the project. Default `.` |
| `output_dir` | Created before the build. Default `build` |
| `depends_on` | Profiles to build first |
| `env` | Environment variables for this step |
| `gdb` | Debugger settings for this profile only |

`source_dir` and `output_dir` must stay inside the project, also after symbolic links are followed. Otherwise the step is refused before anything runs.

## The machine

`[qemu]` needs either `boot_image` or `kernel`. `extra_args` are passed to QEMU as they are.

With `snapshots = true`, the machine boots through an overlay that `qemu-img` creates in PyxForge's cache folder. The guest writes to the overlay, and your image stays as the build left it. At most 10 machine states are kept. When the image changes, earlier states no longer apply. Machines that boot a `kernel` do not support this.

## The debugger

| Key | Default | Values |
|---|---|---|
| `qemu.debug.enabled` | `true` | Start paused with a GDB port |
| `qemu.debug.gdb_port` | `1234` | Any free port |
| `gdb.executable` | `gdb` | For ARM, `gdb-multiarch` |
| `gdb.architecture` | `i8086` | `i8086`, `i386`, `i386:x86-64`, `auto`, `arm` |

## Notes

`[notes] dir` is the folder notes are kept in. It is created with the first note and has to be inside the project.

## When something is wrong

`pyxforge info` and `pyxforge build` stop with status 1 and print the reason:

| Problem | Message |
|---|---|
| The project has no name | `project.name must not be empty` |
| A dependency does not exist | `Profile 'kernel' depends on 'boot', which does not exist` |
| Profiles depend on each other in a circle | `Circular dependency detected involving 'kernel'` |
| Nothing to boot | `Either qemu.boot_image or qemu.kernel must be specified inside [qemu]` |

Keys that PyxForge does not know are ignored, and `pyxforge info` lists them as warnings.
