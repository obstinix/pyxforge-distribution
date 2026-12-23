---
title: Uninstalling
summary: Remove PyxForge, and optionally its settings and the tools it installed.
---
## Windows

Open **Settings › Apps**, find PyxForge and choose **Uninstall**. This removes the program files and shortcuts. It then asks whether to delete your settings, caches and editor data too. The answer is No unless you change it.

Projects are never removed.

## Remove the tools first

Compilers and other toolchains that PyxForge installed can be removed in **Run › Dependency Manager…**, or by name:

```powershell
pyxforge toolchains uninstall mingw-toolchain
```

This also works for QEMU if PyxForge installed it. It runs QEMU's own uninstaller, so Windows asks you to approve.

## Linux

Delete the program you built, and the folders below if you want no trace left.

## Where PyxForge keeps things

| What | Windows | Linux |
|---|---|---|
| Layouts, open files, tool paths | `%AppData%\PyxForge` | `~/.config/PyxForge` |
| Caches and machine states | `%LocalAppData%\PyxForge` | `~/.cache/PyxForge` |
| Toolchains | `%LocalAppData%\PyxForge\toolchains` | `~/.local/share/pyxforge/toolchains` |
| Theme and preferences | `%AppData%\fyne\io.github.obstinix.pyxforge` | Fyne's preferences for `io.github.obstinix.pyxforge` |

`pyxforge clean` removes caches that PyxForge can make again.
