---
title: Uninstalling
summary: How to remove PyxForge, and what else you may want to delete.
---
## The installed version

Windows Settings, Apps, PyxForge, **Uninstall**. It removes the program, its shortcuts, its entries in Explorer's menus and its folder from your `PATH`, and then asks whether to delete your settings, caches and toolchains too. The answer is No unless you change it. Projects are never removed.

## The portable version

Delete its folder.

## What is left

If you kept your settings, or used the portable version, these remain:

```text Folders
%APPDATA%\PyxForge
%APPDATA%\fyne\io.github.obstinix.pyxforge
%LOCALAPPDATA%\PyxForge
%LOCALAPPDATA%\fyne
```

`%LOCALAPPDATA%\PyxForge` holds the toolchains PyxForge installed, and can be large. [Where files are kept](/docs/files) says what is in each folder.

QEMU was installed by its own installer, so Windows lists it as an app of its own. Uninstall it there.

## On Linux

`sudo apt remove pyxforge` removes the package; the AppImage, the portable archive or a build of your own is a file or a folder to delete. Settings stay in `~/.config/PyxForge`, `~/.config/pyxforge`, `~/.config/fyne/io.github.obstinix.pyxforge`, `~/.cache/PyxForge` and `~/.local/share/pyxforge`.
