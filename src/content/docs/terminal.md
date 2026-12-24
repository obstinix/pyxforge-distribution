---
title: The terminal
summary: Real shells side by side, each command with its exit status and time, and output that links to your code.
packages: term, vt, pty, shellint
---
{{shot:terminal | Two terminal panes. The left one shows commands with their exit status and duration, the right one a guest's serial port | Commands as blocks, and QEMU's serial port}}

{{key:terminal.toggle}} shows the terminal, and hides it again when you are in it. {{key:terminal.new}} starts another session.

## Shells

PyxForge finds PowerShell, Windows PowerShell, Command Prompt, Git Bash and every WSL distribution on Windows, and bash, zsh and fish on Linux. The arrow beside the plus sign starts a particular one. [Settings, Terminal](/docs/settings#terminal) picks the one new sessions use.

Sessions are listed on the right. A running program, the guest's serial port and GDB's console are sessions as well. {{cmd:terminal.split}} shows two at once. {{key:terminal.next}} and {{key:terminal.previous}} move between them.

## Command blocks

In PowerShell, bash, zsh and fish, every command is a block that shows its exit status and how long it took. Point at one for its actions, or use the palette:

- {{cmd:terminal.copyCommand}} and {{cmd:terminal.copyOutput}}
- {{cmd:terminal.rerun}}
- {{cmd:terminal.collapse}}
- {{cmd:terminal.sendToProblems}} reads the errors in its output, as a build's are

{{key:terminal.previousPrompt}} and {{key:terminal.nextPrompt}} jump from command to command.

To know where a command starts and ends, PyxForge passes the shell a small script when it starts. Your own shell files are not changed, and Settings can switch this off.

## Links

`Ctrl` and a click on `path:line` in the output opens that place in the editor.

## Keys

The program in the terminal gets every key except the `Ctrl+Shift` ones, {{key:view.nextTab}} and {{key:terminal.toggle}}.

| Keys | What they do |
|---|---|
| `Ctrl+C` | Copies when text is selected, interrupts otherwise |
| `Ctrl+Shift+C`, `Ctrl+Shift+V` | Copy and paste |
| `Ctrl+V` | Pastes too, on Windows |
| `Shift+PageUp`, `Shift+PageDown` | Scroll |
| {{key:terminal.find}} | Find in the output |

A program that asks for the mouse, such as htop, gets it. Hold `Shift` to select text anyway.

## The prompt

[Settings, Terminal](/docs/settings#terminal) can write a [Starship](https://starship.rs) configuration in PyxForge's colours. It asks first, and you install Starship and a Nerd Font yourself.
