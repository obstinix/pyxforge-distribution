---
title: Installation
summary: Install PyxForge on Windows, check the file first, or build it from source on Linux.
---
PyxForge is one program, both the desktop app and a command-line tool. It edits files and runs a terminal with nothing else installed. Compilers, QEMU and GDB are added afterwards, and nothing is downloaded unless you ask for it.

## Windows

1. Get `{{file}}` ({{size}}) from the [download page](/download).
2. Check it, as described below.
3. Run it.

It installs for your account only, without administrator rights, into `%LOCALAPPDATA%\Programs\PyxForge`. To install into `Program Files` instead, choose "all users" on the first page; that needs an administrator. Setup adds a Start menu entry and, if you tick it, a desktop shortcut. It downloads nothing.

### Check the file

In PowerShell, in the folder you downloaded to:

```powershell
Get-FileHash .\{{file}} -Algorithm SHA256
```

The result must equal the SHA-256 on the [download page](/download), which is also in `SHA256SUMS.txt` in the release. Upper and lower case do not matter.

Every release also carries signed build provenance. With the [GitHub CLI](https://cli.github.com/) you can confirm that the file was built by the repository's release workflow:

```powershell
gh attestation verify .\{{file}} --repo obstinix/PyxForge
```

### If Windows shows a warning

The installer is not code-signed yet, so SmartScreen may say *Windows protected your PC*. If the checksum matched, choose **More info**, check the file name, then **Run anyway**.

### What is installed

| File | What it is |
|---|---|
| `PyxForge.exe` | The desktop app, opened by the Start menu entry |
| `pyxforge.com` | The same program for the command line: `pyxforge build`, `pyxforge doctor` and the others |
| `git\` | MinGit, Git for Windows' minimal build, used by the Git tab and the terminal |
| `LICENSE.txt`, `THIRD-PARTY-NOTICES.txt` | The licences of PyxForge and of everything it includes |

### Use it from any terminal

Add the install folder to your `PATH`, or run the program by its full path:

```powershell
& "$env:LOCALAPPDATA\Programs\PyxForge\pyxforge.com" doctor
```

## Linux

There is no Linux package to download. Build PyxForge from source with Go 1.27.5 or newer and a C compiler. On Ubuntu or Debian:

```sh
sudo apt-get install gcc libgl1-mesa-dev libx11-dev xorg-dev libwayland-dev libxkbcommon-dev
git clone https://github.com/obstinix/PyxForge.git
cd PyxForge
go build -o pyxforge ./cmd/pyxforge
./pyxforge
```

An older Go, from 1.21, downloads the version it needs by itself.

## macOS

macOS is not supported.

## Next

Check the [requirements](/docs/requirements), or go on to [your first project](/docs/getting-started).
