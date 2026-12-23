---
title: Features
summary: What each part of PyxForge does.
---
## Editor

- Tabs, and up to three groups side by side.
- Find and replace, folding and go to line.
- Completion, hover, definitions, references, rename and formatting through language servers. C, C++, Go and Rust are tested against theirs on every change.
- Files keep their encoding, and each line its own ending. A file that changed on disk is never written over without asking.

## Build and run

- Build profiles come from [`pyxforge.toml`](/docs/configuration), and one profile can depend on others.
- Problems lists errors from GCC, Clang, MSVC, Cargo and SARIF output, and marks them in the editor.
- Run Current File compiles or runs a single file without a project.

## Debugger

- Breakpoints, stepping by line, the call stack, arguments, variables and watches for C, C++ and Rust programs.
- For a machine in QEMU: registers with decoded flags, memory, disassembly, the call stack and a map of the boot sector. 16-bit code works too.
- The debugger port of a virtual machine is open to this computer only.

Python, JavaScript, Go and Java are debugged at their own debugger's command line, without the call stack and variables views.

## Virtual machine

- Boot a disk image or a kernel in QEMU.
- Type into its serial port.
- Save the machine's state and return to it.
- **Set Up Machine…** writes the configuration for a project that has none.

## Terminal

- PowerShell, bash, zsh, fish, Git Bash and WSL, in sessions side by side.
- Each command shows its exit status and how long it took. You can copy its output, run it again or send its errors to Problems.
- `Ctrl+click` on a `file:line` in the output opens it in the editor.
- QEMU's serial port and GDB's console are sessions as well.

## Git

- Side-by-side diffs, staging and commits.
- Branches, stashes and worktrees.
- Merge and rebase, with conflicts.
- Fetch, pull and push. Passwords and passphrases are asked for in the window.

## Project graph

The graph shows which files include, import or call which, linker scripts included. Each folder has a colour, and the most used files are named. Click a file to open it.

## Notes

Notes are Markdown files in your project that link to files, lines and symbols, with backlinks and a preview.

## Binary inspection

PyxForge checks boot sectors and shows a hex view, ELF headers, sections and symbols, in the window or with `pyxforge inspect`.

## Appearance

There are 24 themes, on frosted glass or flat. Three are made for contrast: High Contrast Dark, High Contrast Light and Pure Black. Panels move between the sidebars and the bottom, and you can save layouts.

## Privacy and safety

- No account, no telemetry and no crash reporting to anyone.
- PyxForge works offline. It uses the network only when you check for updates, install a toolchain or use a Git remote. A weekly update check exists and is off by default.
- Opening a project runs nothing from it until you trust the folder.
