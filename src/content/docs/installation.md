---
title: Installation
summary: The installer for Windows, the package and the AppImage for Linux, and how to check them.
packages: cmd/pyxforge, tools/winpkg
---
## Install on Windows

1. Download [{{file}}](/download) ({{size}}).
2. Check its SHA-256. The [download page](/download) does this for you when you drop the file on it, or run this in PowerShell and compare:

```powershell
Get-FileHash .\{{file}} -Algorithm SHA256
```

3. Run it.

The installer puts PyxForge into `%LOCALAPPDATA%\Programs\PyxForge` for your account only. To install for everyone on the computer, choose "all users" on its first page; that goes into `Program Files` and does need an administrator. It downloads nothing, and starts PyxForge only if you tick the box at the end.

Two more boxes are off until you tick them: "Open with PyxForge" in Explorer's menus for files and folders, and `pyxforge` on your `PATH`. Uninstalling takes both back.

### When Windows asks

The installer is not code-signed yet, so SmartScreen may say *Windows protected your PC*. If the SHA-256 matched, choose **More info**, then **Run anyway**.

### Check where it was built

Every release file carries signed build provenance. With the [GitHub CLI](https://cli.github.com/):

```powershell
gh attestation verify .\{{file}} --repo obstinix/PyxForge
```

This checks that the file was built by the repository's own release workflow, from the tagged commit.

## What is installed

| File | What it is |
|---|---|
| `PyxForge.exe` | The desktop app. The Start menu entry runs it. It opens no console window |
| `pyxforge.com` | The same program for a terminal. Windows prefers `.com` to `.exe` when you type `pyxforge` |
| `git\` | MinGit, Git for Windows' minimal build, unchanged |
| `LICENSE.txt`, `THIRD-PARTY-NOTICES.txt` | PyxForge's licence and those of everything it includes |

The Start menu entry opens the Welcome page. Setup copies the boot-sector example into `Documents\PyxForge Projects` the first time, and the [tutorial](/docs/tutorial) uses the same program.

## Use it from any terminal

Tick "Add pyxforge to your PATH" in the installer, and every terminal opened from then on finds `pyxforge`. Without it, call the program by its path:

```powershell
& "$env:LOCALAPPDATA\Programs\PyxForge\pyxforge.com" doctor
```

## Without installing

The release also has a portable archive with the same files, the boot-sector example and a one-page guide. Unzip it anywhere and run `PyxForge.exe`. Settings still go to your user profile, in the [usual folders](/docs/files).

## Linux

The [release](/releases) has three files for x86-64, built and tested on Ubuntu 24.04. Their checksums are in `SHA256SUMS-linux.txt`.

| File | How to use it |
|---|---|
| `.deb` | For Ubuntu. It adds `pyxforge` and an entry in the applications menu |
| `.AppImage` | One file for other distributions: make it executable and run it. Where FUSE is missing, set `APPIMAGE_EXTRACT_AND_RUN=1` |
| `.tar.gz` | One folder: extract it and run `./pyxforge` |

```sh
sudo apt install ./PyxForge-*-linux-x64.deb
pyxforge
```

Compilers, GDB, NASM and QEMU come from your package manager; `pyxforge doctor --commands` prints the commands. You can also [build it from source](/docs/building-from-source).

## Next

[The first start](/docs/first-run) finds your tools and offers to install what is missing.
