---
title: The editor
summary: Tabs and groups, finding and replacing, folding, and how files are kept exactly as they were.
packages: ui/codeedit, textbuf, syntax, textfile
---
{{shot:edit | Two editor groups with pyxforge.toml and boot.asm, and the outline of boot.asm beside them | Two groups side by side}}

## Opening files

- {{key:go.file}} finds a file by part of its name. {{key:file.open}} opens one from anywhere.
- One click in the explorer shows a file in a tab that the next click reuses; its name is in italics. A double click, or an edit, keeps the tab.
- {{key:editor.symbols}} goes to a function, type, label or heading in the file. {{cmd:go.line}} goes to a line.
- The Search panel looks through every file of the folder.

Binary files open as [bytes](/docs/binary-inspection), so that no editing command can damage them.

## Tabs and groups

{{cmd:view.splitRight}} moves a tab into a group on its right. There can be three groups, and a file is in one of them at a time. {{key:view.nextTab}} and {{key:view.previousTab}} move through the tabs of the active group.

Right-click a tab to close others, close those to the right, or pin it. A pinned tab stays at the front and is left open by the commands that close several. Tabs, groups and pins come back when you open the folder again.

## Editing

| Keys | What they do |
|---|---|
| `Ctrl+Space` | Ask for completions |
| `Ctrl+/` | Comment or uncomment the selected lines |
| `Tab`, `Shift+Tab` | Indent and outdent |
| `Ctrl+Z`, `Ctrl+Y` | Undo and redo |
| `Ctrl+Left`, `Ctrl+Right` | Move by words |
| `Ctrl+Home`, `Ctrl+End` | Go to the start and end of the file |
| `F9` | Set or clear a breakpoint on this line |

These are the editor's own and stay as they are. The [other shortcuts](/docs/keyboard-shortcuts) can be changed.

## Find and replace

{{key:edit.find}} opens the find bar under the file, and {{key:edit.replace}} adds the replace field. It searches for literal text, with Match case and Whole word. Enter goes to the next match and Esc closes it.

## Folding and bookmarks

Click the narrow column between the line numbers and the text to fold the block that starts there, or use {{cmd:editor.fold}}. {{cmd:bookmarks.toggle}} marks a line, and the Bookmarks panel lists them all.

## Your file stays your file

- A file keeps its encoding, and every line its own ending, even when a file mixes them.
- A file that changed on disk is reloaded. If you had unsaved changes as well, PyxForge asks before either version is lost.
- Highlighting runs beside typing and never holds it up.

## Large files

| Above | What changes |
|---|---|
| 2 MB | No colours and no language server |
| 50 MB | Text opens read-only |
| 512 MB | Any file opens in the hex view, which reads only what is on the screen |

These limits are in [Settings, Files and explorer](/docs/settings#files-and-explorer).
