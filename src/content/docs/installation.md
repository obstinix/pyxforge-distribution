---
title: Installation
summary: Download the installer, check it, run it. No administrator rights are needed.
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

The Start menu entry opens `Documents\PyxForge Projects`. Setup copies the boot-sector example there the first time, and the [tutorial](/docs/tutorial) uses the same program.

## Use it from any terminal

The installer does not change your `PATH`. Either add the install folder to it (Settings, System, About, Advanced system settings, Environment Variables), or call the program by its path:

```powershell
& "$env:LOCALAPPDATA\Programs\PyxForge\pyxforge.com" doctor
```

## Without installing

The release also has a portable archive with the same files, the boot-sector example and a one-page guide. Unzip it anywhere and run `PyxForge.exe`. Settings still go to your user profile, in the [usual folders](/docs/files).

## Linux

Linux is supported, and built from source for now. [Building from source](/docs/building-from-source) has the packages and commands.

## Next

[The first start](/docs/first-run) finds your tools and offers to install what is missing.
