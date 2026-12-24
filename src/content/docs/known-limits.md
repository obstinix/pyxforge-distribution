---
title: Known limits
summary: What PyxForge does not do, or does not do yet.
---
## Platforms

- macOS: not yet. Coming soon.
- On Linux there is no package yet; you [build it from source](/docs/building-from-source).
- Windows on ARM has no build of its own.

## Installing

The installer is not code-signed, so Windows SmartScreen warns the first time.

## Debugging

- Python, JavaScript, Go and Java are debugged at their own debugger's command line, without the call stack and variables panels.
- Rust programs built for the MSVC target cannot be debugged. The GNU target works.
- Saved machine states need a `boot_image`; they do not work with `kernel`.
- With a hardware accelerator, breakpoints and stepping can be less exact.

## The interface

- Screen readers cannot read the window. [The command line can be used instead](/docs/accessibility).
- The editor has at most three groups, and the terminal at most two panes.
- There is one window for each running copy.
- There are no plugins and [no public API](/docs/integration).

## Beta

Version 3.1 is in beta. It is ready to be used and still being improved, and [reports](https://github.com/obstinix/PyxForge/issues/new/choose) are what the beta is for.
