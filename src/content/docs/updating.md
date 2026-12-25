---
title: Updating
summary: How to find a new version and install it over the old one.
packages: update
---
## Install the new one over the old

Run the newer installer. It finds the existing installation, asks a running PyxForge to save and close, and replaces the program. Settings, layouts, tool paths, toolchains and projects are kept.

A portable copy is updated by unzipping the new archive in its place. Settings are kept, because they are [in your user profile](/docs/files).

On Ubuntu, install the newer `.deb` over the old one.

## Finding out that there is one

- {{cmd:help.updates}} in the Help menu asks GitHub, shows what is new, and can download the installer. The download is checked against the release's SHA-256, and runs only when you say so.
- `pyxforge update` does the same in a terminal. `--download` fetches the file and runs nothing.
- **Settings, General, Check for updates automatically** asks once a week and tells you. It is off at first.

PyxForge never updates itself without asking.

## Going back

Uninstall, then install the older version from [GitHub Releases](https://github.com/obstinix/PyxForge/releases). Choose to keep your settings when the uninstaller asks.

## From an earlier beta

Run the installer over it. Earlier betas could stay in memory after their window was closed; the installer ends those copies.
