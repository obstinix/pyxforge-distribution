---
title: Keyboard shortcuts
summary: Every shortcut, by what it is for, and the rules behind them.
packages: ui/shell, ui/codeedit
---
The lists on this page are read out of PyxForge's source. On your own copy, {{cmd:help.keys}} shows them, and [Settings, Hotkeys](/docs/settings#hotkeys) changes them.

## Which keys PyxForge takes

- `Ctrl+Shift` with another key belongs to PyxForge wherever you are.
- The usual `Ctrl` keys, such as {{key:file.save}} and {{key:edit.find}}, belong to it except in the terminal, where the shell gets them.
- {{key:view.nextTab}} and {{key:terminal.toggle}} work everywhere.
- `Alt` and `Ctrl+Alt` are never used, because many keyboard layouts need AltGr to type `{ } [ ] \`.

## All shortcuts

{{shortcuts}}

## In the editor

These belong to the editor itself and cannot be changed.

| Keys | What they do |
|---|---|
| `F9` | Set or clear a breakpoint |
| `F12` | Go to definition |
| `Shift+F12` | Find references |
| `F2` | Rename a symbol |
| `Ctrl+K` | Describe the symbol at the cursor |
| `Ctrl+Space` | Completions |
| `Ctrl+/` | Comment or uncomment lines |
| `Tab`, `Shift+Tab` | Indent and outdent |
| `Ctrl+Z`, `Ctrl+Y` | Undo and redo |

## In the explorer

| Keys | What they do |
|---|---|
| `Enter` | Open the file |
| `Space` | Preview it |
| `F2` | Rename it |
| `Delete` | Move it to the Recycle Bin, after asking |

## In the terminal

`Ctrl+Shift+C` and `Ctrl+Shift+V` copy and paste. `Ctrl+C` copies when text is selected and interrupts otherwise. `Shift+PageUp` and `Shift+PageDown` scroll. Everything else goes to the program.

## In the graph

The arrows move, `+` and `-` zoom, `0` fits everything. `Tab` goes from node to node, `Enter` opens one, `Esc` lets go.

## Changing one

In Settings, Hotkeys, choose **Change** beside a command and press the new key. It can be `Ctrl` or `Ctrl+Shift` with another key. If another command has it, PyxForge asks before moving it. `Backspace` removes a shortcut and `Esc` leaves it alone.
