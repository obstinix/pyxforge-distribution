---
title: Architecture
summary: One Go program, what is in it, and which other programs it starts.
packages: cmd/pyxforge, ui/shell, proc
---
PyxForge is one program, `cmd/pyxforge`, that is both the desktop app and the command line. The window is drawn with [Fyne](https://fyne.io) and OpenGL. There is no browser engine in it.

{{diagram:architecture}}

The interface calls ordinary Go packages, and those own the programs PyxForge starts. The command line calls the same packages, which is why `pyxforge build` and the Build panel cannot disagree. [Explore](/explore) has all of them, with what each imports.

## The packages

| Package | What it does |
|---|---|
| `ui/shell` | The window: panels, menus, commands, settings, and what connects the rest |
| `ui/kit`, `ui/theme` | Controls, colours, sizes and the glass |
| `ui/codeedit`, `textbuf`, `syntax` | The editor, its text, and highlighting |
| `lsp` | A client for language servers |
| `pty`, `vt`, `term`, `ui/termview` | Pseudo-terminals, the terminal emulator, sessions, and drawing them |
| `config`, `build`, `runfile` | `pyxforge.toml`, build steps, running a single file |
| `qemu`, `gdb`, `inspect`, `listing` | The machine, the debugger, binaries and assembler listings |
| `git`, `diff`, `askpass` | Git, and its questions for a password |
| `graph`, `outline`, `notes` | The project graph, symbols, Markdown notes |
| `toolchain`, `managed` | Finding tools, and installing them |
| `workspace` | Saved layouts and trusted folders |
| `proc` | Child processes that end with PyxForge |

## One thread draws

Fyne draws on one thread. Anything that can take time, such as walking a folder, a build or a language server's answer, runs beside it and hands over its result. The terminal, the graph's layout and highlighting work this way too, so typing does not wait for them.

## No process is left behind

QEMU, GDB, compilers, shells and language servers end when PyxForge does, even when it is killed. On Windows they belong to a job object that the system closes with it. On Linux the kernel is asked to end them with their parent.

Programs are started with a list of arguments, never through a shell.

## When something breaks

A failure in work beside the window is caught, written to a [log on your computer](/docs/files), and shown as a notification. The window goes on. Nothing is sent anywhere.
