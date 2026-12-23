---
title: FAQ
summary: Short answers, and the known limits.
---
## Is it finished?

PyxForge 3.1 is in beta testing. It is ready to be used and still being improved. If something goes wrong or could work better, please [say so](https://github.com/obstinix/PyxForge/issues/new/choose).

## What does it cost?

Nothing. PyxForge is open source under the [Apache License 2.0](https://github.com/obstinix/PyxForge/blob/main/LICENSE).

## Do I need an account, or a connection?

No account. PyxForge works offline and sends no telemetry. The [privacy policy](https://github.com/obstinix/PyxForge/blob/main/PRIVACY.md) lists the few things that use the network, all of them when you ask.

## Is it built on a browser?

No. It is a single program written in Go, with its interface drawn by [Fyne](https://fyne.io). There is no browser engine inside.

## Which languages can I debug?

C, C++ and Rust with the call stack and variables. Python, JavaScript, Go and Java at their own debugger's command line. Boot sectors and kernels in QEMU, by instruction.

## Does it run a project's code when I open it?

No. Builds, hooks and language servers that can run its code wait until you trust the folder.

## Is there a portable version?

Yes, it is attached to each release on [GitHub](https://github.com/obstinix/PyxForge/releases).

## Can I use it without the window?

Yes. `pyxforge build`, `run`, `inspect` and `doctor` do the main work in a terminal.

## Known limits

- The installer is not code-signed, so Windows SmartScreen may warn.
- macOS is not supported.
- Linux has no published package. It is built from source.
- Python, JavaScript, Go and Java are debugged without the call stack and variables views.
- Rust programs built for the MSVC target cannot be debugged. The GNU target works.
- Screen readers cannot read the window yet. Everything can be reached from the keyboard, and the command line works with a screen reader.
