---
title: Trust
summary: Opening a folder runs nothing from it. What waits until you say so, and how to take it back.
packages: workspace, git, lsp
---
A project can name programs to run: a build step, a Git hook, a script that a language server evaluates. Someone else's project could name something harmful. So PyxForge asks, once for each folder.

## What works in any folder

Opening it, editing, searching, highlighting, the terminal, the graph, notes, reading Git's status and history, and language servers that only read, such as clangd.

While a folder is not trusted, Git runs without the repository's own hooks, filters and file-system monitor.

## What waits for trust

- Building, and running or debugging in QEMU
- Running or debugging the current file
- Git operations that would run the repository's own hooks folder
- Language servers that can run a project's code: gopls, rust-analyzer, pyright, TypeScript's, asm-lsp and lua-language-server

The first time you ask for one of these, PyxForge shows the exact commands it would run. **Cancel** runs nothing. Trusting the folder runs them, and is remembered, for the folders inside it as well.

## Taking it back

{{cmd:workspace.revokeTrust}} is in the palette, and [Settings, Trusted Folders](/docs/settings#trusted-folders) lists every folder you trust. {{cmd:workspace.trust}} trusts one without running anything.

## What trust does not do

It is not a sandbox. A build you allow can do whatever you can. Read `pyxforge.toml` and the Makefile of a project you did not write before you trust it, as you would before typing `make`.

A guest in QEMU is separated from your computer by QEMU.

## Limits that hold everywhere

- Arguments are passed directly, never through a shell, so a file name cannot smuggle in a command.
- Build folders and notes have to stay inside the project.
- `pyxforge build` on the command line does not ask. Typing it is the decision.
