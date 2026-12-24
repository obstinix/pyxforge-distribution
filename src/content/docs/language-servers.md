---
title: Language servers
summary: Completion, hover, definitions, references, rename, formatting and diagnostics, from the servers you have installed.
packages: lsp
---
A language server is a separate program that knows one language. PyxForge starts the right one when you open a file, and stops it with the window. It finds them; it does not bundle them.

{{shot:tour-edit | kmain.c with a completion list open: vga_write and vga_write_hex with their parameters | clangd completing a kernel's own functions}}

## What they add

| What | How |
|---|---|
| Completion | While you type, or `Ctrl+Space` |
| Description of a symbol | `Ctrl+K` in the editor |
| Go to definition | `F12`, or {{cmd:editor.definition}} |
| References | `Shift+F12`; they open in the palette |
| Rename | `F2`, in every file at once |
| Format | {{cmd:editor.format}} |
| Problems | Marked in the text and listed in Problems; rest the pointer on one to read it |
| Outline and symbols | The Outline panel, and {{key:editor.symbols}} |

Without a server, highlighting, folding, search and a simpler outline still work. PyxForge says once which server a file could use.

## Which servers

{{servers}}

A server marked *in a trusted folder* can run code that belongs to the project, such as a build script. It starts only once you [trust the folder](/docs/trust).

`clangd`, `gopls` and `rust-analyzer` are tested against C, C++, Go and Rust on every change to PyxForge.

## Installing one

`pyxforge doctor` names the servers it looks for and how to get each:

{{run:doctor-commands}}

If a server is installed but not found, choose its program in {{cmd:tools.doctor}}.

## clangd and your include folders

clangd reads `compile_commands.json`, which CMake and others write. Without it, clangd guesses, and may not find headers of a kernel that brings its own. A `.clangd` file in the project's root can name the include folders and the target.
