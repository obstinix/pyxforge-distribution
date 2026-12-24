---
title: Where files are kept
summary: Settings, caches, toolchains and logs, on Windows and Linux.
packages: workspace, crash, snapshot, managed
---
PyxForge writes nothing into your projects except what you ask for: files you save, notes, and what your build tools make.

| What | Windows | Linux |
|---|---|---|
| Preferences: theme, fonts, keys | `%APPDATA%\fyne\io.github.obstinix.pyxforge` | `~/.config/fyne/io.github.obstinix.pyxforge` |
| Open files and layout of each folder | `%APPDATA%\PyxForge\workspaces` | `~/.config/PyxForge/workspaces` |
| Diagnostic snapshots, 50 for each folder | `%APPDATA%\PyxForge\snapshots` | `~/.config/PyxForge/snapshots` |
| Tool paths chosen in Doctor | `%APPDATA%\PyxForge\tools.json` | `~/.config/PyxForge/tools.json` |
| Folders you trust | `%APPDATA%\PyxForge\trusted-folders.json` | `~/.config/PyxForge/trusted-folders.json` |
| Fonts of your own, as TTF files | `%APPDATA%\PyxForge\fonts` | `~/.config/PyxForge/fonts` |
| Logs of crashes, the newest 20 | `%APPDATA%\PyxForge\logs` | `~/.config/pyxforge/logs` |
| Saved machine states | `%LOCALAPPDATA%\PyxForge\qemu` | `~/.cache/PyxForge/qemu` |
| Programs made by Run Current File | `%LOCALAPPDATA%\PyxForge\run` | `~/.cache/PyxForge/run` |
| Installed toolchains | `%LOCALAPPDATA%\PyxForge\toolchains` | `~/.local/share/pyxforge/toolchains` |
| The log of toolchain installs | `%LOCALAPPDATA%\PyxForge\logs\toolchains.log` | `~/.local/share/pyxforge/logs/toolchains.log` |
| Projects from the Start menu | `Documents\PyxForge Projects` | – |

The program itself is in `%LOCALAPPDATA%\Programs\PyxForge`, unless you chose to install it for everyone.

## Making room

`pyxforge clean` removes what can be made again: compiled programs, and the saved layouts of folders that no longer exist.

{{run:clean}}

## Taking settings to another computer

There is no sync. Copy the preferences folder while PyxForge is closed. Tool paths and toolchains belong to the computer they are on.
