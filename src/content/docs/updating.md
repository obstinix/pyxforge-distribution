---
title: Updating
summary: Move to a newer version and keep your settings, projects and tools.
---
## Look for a new version

Choose **Help › Check for Updates…** in the app, or run:

```powershell
pyxforge update
```

PyxForge asks GitHub whether a newer version exists and shows its notes. It can download the installer, checks it against the release's SHA-256, and runs it only when you say so.

It does not look by itself. If you want it to, turn on **Settings › General › Check for updates automatically**. It then asks at start-up, at most once a week, and only notifies you.

## Update by hand

Get the newest installer from the [download page](/download) and run it. It finds your existing installation, asks a running PyxForge to save and close, and replaces the program files.

Settings, tool paths, editor data and projects are kept. This is also how you come from a 3.0 preview or an earlier beta.

## Update from source

In your copy of the repository:

```sh
git pull
go build -o pyxforge ./cmd/pyxforge
```

## What changed

The [releases page](/releases) lists what is new in {{version}}. Older versions are in the [full changelog](https://github.com/obstinix/PyxForge/blob/main/CHANGELOG.md).
