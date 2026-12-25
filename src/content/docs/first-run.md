---
title: The first start
summary: The setup wizard looks for your tools, installs what you choose, and opens a first project.
packages: ui/shell, managed, toolchain
---
The first time PyxForge starts, it opens a wizard with five steps. You can skip it, and open it again later with {{cmd:help.setup}}.

{{shot:wizard | The setup wizard asking what you will build, with systems and OS development chosen | Step two of the wizard}}

## The steps

1. **Welcome.** What the wizard does. Nothing is downloaded unless you choose it.
2. **What you will build.** Systems and OS development, Rust, Go, Python, Java, JavaScript and TypeScript, or General. This decides which tools the next steps check.
3. **Your tools.** What was found on this computer, with versions, and what is missing.
4. **Install.** Missing tools that PyxForge can install itself go into its own folder, each pinned to a version and checked against its publisher's SHA-256. Others run their own installer in a terminal, with the command shown first. Installs go on in the background.
5. **First project.** Make a new project, or open a folder.

## The window

| Part | What is there at first |
|---|---|
| Left sidebar | Explorer, Search, Outline, Bookmarks |
| Middle | The editor, in up to three groups side by side |
| Right sidebar | Local graph, Backlinks, Breakpoints; Registers, Disassembly and the others while you debug |
| Bottom dock | Terminal, Build, Problems, Git, Log; Machine, Snapshots and Memory for a project that boots |

Every panel can be [moved](/docs/themes-and-layouts). {{key:view.explorer}}, {{key:view.panel}} and {{key:view.inspector}} show and hide the three sides.

## One key to remember

{{key:view.commands}} opens the command palette. Every command is in it, with its shortcut, so nothing depends on knowing a key.

Next: [boot your first sector](/docs/tutorial).
