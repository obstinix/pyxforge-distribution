---
title: Keyboard shortcuts
summary: The default keys, how to change them, and which keys the editor and terminal keep.
---
Every command is in the command palette, `Ctrl+Shift+P`, so nothing depends on remembering a key.

## Files and tabs

| Keys | Command |
|---|---|
| `Ctrl+N` | New File |
| `Ctrl+O` | Open File… |
| `Ctrl+P` | Go to File |
| `Ctrl+S` | Save |
| `Ctrl+Shift+S` | Save As… |
| `Ctrl+W` | Close Editor Tab |
| `Ctrl+Shift+W` | Close All Editor Tabs |
| `Ctrl+Tab` | Next Tab |
| `Ctrl+Shift+Tab` | Previous Tab |

## Editing

| Keys | Command |
|---|---|
| `Ctrl+F` | Find |
| `Ctrl+H` | Find and Replace |
| `F12` | Go to definition |
| `Shift+F12` | List references |
| `F2` | Rename the symbol |
| `Ctrl+K` | Show the language server's description |
| `Ctrl+Space` | Completions |
| `Ctrl+/` | Comment or uncomment lines |
| `Ctrl+Shift+O` | Go to Symbol in File |

## Build, run and debug

| Keys | Command |
|---|---|
| `Ctrl+Shift+B` | Build |
| `Ctrl+Shift+F9` | Run Current File |
| `Ctrl+Shift+R` | Run in QEMU |
| `Ctrl+Shift+D` | Debug in QEMU |
| `Ctrl+Shift+F2` | Stop QEMU |
| `F9` | Set or clear a breakpoint |
| `Ctrl+Shift+F5` | Continue |
| `Ctrl+Shift+F10` | Step Over |
| `Ctrl+Shift+F11` | Step Into |
| `Ctrl+Shift+F12` | Step Out |
| `Ctrl+Shift+M` | Show Problems |
| `Ctrl+Shift+F8` | Next Problem |
| `Ctrl+Shift+F7` | Previous Problem |

## Terminal

| Keys | Command |
|---|---|
| ``Ctrl+` `` | Show or Hide Terminal |
| ``Ctrl+Shift+` `` | New Terminal |
| `Ctrl+Shift+]` | Next Terminal |
| `Ctrl+Shift+[` | Previous Terminal |
| `Ctrl+Shift+F` | Find in Terminal Output |
| `Ctrl+Shift+Up` | Previous Command in Terminal |
| `Ctrl+Shift+Down` | Next Command in Terminal |
| `Ctrl+Shift+C`, `Ctrl+Shift+V` | Copy and paste |

## Window

| Keys | Command |
|---|---|
| `Ctrl+Shift+P` | Show All Commands |
| `Ctrl+Shift+E` | Toggle Left Sidebar |
| `Ctrl+Shift+J` | Toggle Bottom Dock |
| `Ctrl+Shift+I` | Toggle Right Sidebar |
| `Ctrl+Shift+G` | Show Git |
| `Ctrl+Shift+,` | Open Settings |

## Change a key

Open **Settings › Hotkeys**, choose **Change** next to a command and press the new key. Backspace removes the key and Esc leaves it as it was. If another command has the key, PyxForge asks before moving it. **Reset All Keys** brings the defaults back. The editor's own keys, such as `F9`, stay as they are.

## Who gets a key

- `Ctrl+Shift` combinations belong to PyxForge wherever the focus is.
- In the terminal, plain `Ctrl` keys go to the shell: `Ctrl+W` deletes a word and `Ctrl+R` searches the history.
- PyxForge never uses `Alt` or `Ctrl+Alt`, because many keyboard layouts need AltGr for brackets and braces.
