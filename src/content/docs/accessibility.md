---
title: Accessibility
summary: What works with the keyboard, with low vision and with reduced motion, and what does not work yet.
packages: ui/theme, cli
---
## Keyboard

Everything in PyxForge can be done from the keyboard. {{key:view.commands}} lists every command. `Tab` and `Shift+Tab` move through a dialog or a panel, a ring shows where you are, `Space` or `Enter` presses a control, and `Esc` closes a dialog. {{cmd:view.focusEditor}}, {{cmd:view.focusPanel}}, {{cmd:view.focusExplorer}} and {{cmd:view.focusInspector}} jump between the parts of the window.

## Seeing

- In all {{count:themes}} themes, text has a contrast of at least 4.5 to 1. High Contrast Dark, High Contrast Light and Pure Black are made for more.
- **Settings, Appearance, Material, Flat** makes every surface opaque.
- The text of the editor and of the terminal has its own size, and the window follows the system's scaling.

## Motion

**Settings, Appearance, Reduce motion** switches animation off.

## Screen readers

The window cannot be read by a screen reader yet, because the toolkit it is drawn with does not expose PyxForge's own controls. The command line does the main work in a terminal, which a screen reader does read:

```sh
pyxforge build
pyxforge run
pyxforge inspect build/boot.bin
pyxforge doctor
```

Projects are plain folders, so any editor that works for you can be used beside it.

If something is hard to use, please [say what you use and what happened](https://github.com/obstinix/PyxForge/issues).
