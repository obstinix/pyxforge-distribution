---
title: Toolchains and Doctor
summary: See which tools PyxForge found, install missing ones, and choose another copy.
packages: managed, toolchain
---
## Doctor

{{cmd:tools.doctor}} lists every tool PyxForge can use: whether it was found, which version, where, and what it is for. If the wrong one was found, choose **Choose…** and pick another. **Use Default** goes back to finding it automatically.

From a terminal, on a computer where little is installed:

{{run:doctor}}

`pyxforge doctor` ends with status 1 when something a project usually needs is missing. `--commands` prints the commands that would install the rest, for you to read and run.

## The Dependency Manager

On Windows, {{cmd:tools.dependencies}} installs these itself:

{{toolchains}}

{{shot:toolchains | Settings, Toolchains, with the Dependency Manager, Doctor and the setup wizard | Settings, Toolchains}}

- Every download is pinned to a version and checked against its publisher's SHA-256 before anything is unpacked.
- They go into PyxForge's own folder. Your `PATH` and your own installations stay as they are.
- A download that fails or is cancelled leaves what was there before.
- QEMU is different: its publisher ships an installer that needs an administrator. PyxForge downloads and checks it, then Windows asks you to approve. A QEMU you installed yourself is used as it is.

On Linux, use your package manager. Doctor names the packages.

## From the command line

{{run:toolchains}}

```powershell
pyxforge toolchains install mingw-toolchain
pyxforge toolchains verify mingw-toolchain
pyxforge toolchains uninstall mingw-toolchain
```

Installing again repairs an install that `verify` finds incomplete.
