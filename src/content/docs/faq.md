---
title: Questions and answers
summary: Short answers to what people ask first.
---
## What is PyxForge for?

Writing the software closest to the machine: bootloaders, kernels, firmware. It puts the editor, the terminal, QEMU and GDB in one window, around one small project file. It is an editor for other programs as well.

## Is it free?

Yes. It is open source under the [Apache License 2.0](https://github.com/obstinix/PyxForge/blob/main/LICENSE).

## Is it built on Electron or VS Code?

No. It is a native program written in Go, with its own editor and terminal, and no browser engine in it.

## Is it safe to install when Windows warns me?

The warning is about a missing signature, not about something found in the file. Check the [SHA-256](/download) first. If it matches, the file is the one PyxForge published.

## Does it work offline?

Yes. It uses the network only when you [ask it to](/docs/privacy).

## Do I need QEMU and GDB to use it?

Only to boot and debug. The editor, the terminal and Git need nothing else.

## Can I use my own compiler?

Yes. A build step runs whatever program you name. A cross-compiler such as `x86_64-elf-gcc` works when it is on `PATH`, or when you choose it in [Doctor](/docs/toolchains).

## Can I use it for a language that is not listed?

Any text can be edited, and any tool can be a build step. Completion needs one of the [language servers it knows](/docs/language-servers).

## Does it run on a Mac?

Not yet. Coming soon.

## Are there plugins?

No. [Integration](/docs/integration) says what you can use instead.

## Can I open an existing project?

Yes, any folder. To build and boot from PyxForge, add a [pyxforge.toml](/docs/pyxforge-toml). A single step that calls your `make` is enough to begin with.

## Why are the pictures on this site so dark?

Because the program is. It also has {{count:themes}} themes, some of them [light](/docs/themes-and-layouts).
