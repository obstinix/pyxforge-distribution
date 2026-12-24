---
title: Integration
summary: There is no plugin system and no public API. The command line and its JSON output are the way in.
---
PyxForge has no plugin system, and no extension can be installed. It has no public API either: its Go packages are under `internal/`, which Go does not let other modules import, and they change without notice.

What you can build on is the command line. Its commands, options, exit status and JSON are meant to be used by other programs.

## In a script

```sh
pyxforge build && pyxforge inspect build/boot.bin
```

[Exit status](/docs/cli#exit-status) 0 means it worked, 1 that a problem was found, 2 that the command line was wrong.

## In CI

`pyxforge build --json` gives one result with every step and every diagnostic. For instance, to print each error on a line of its own:

```sh
pyxforge build --json | jq -r '.steps[].diagnostics[]? | select(.severity == "error") | "\(.file):\(.line): \(.message)"'
```

## In an editor

An editor that can run a command and read `file:line` messages can use `pyxforge build` as its build command. The messages of the compilers are passed through unchanged.

## With a debugger of your own

`pyxforge run --debug` starts the machine paused and offers GDB's remote protocol on a local port. Any debugger that speaks it [can connect](/docs/debugging-qemu#by-hand).

## What you can count on

A project's [pyxforge.toml](/docs/pyxforge-toml) from an older version keeps working: files from PyxForge 2 open as they are. While 3.1 is in beta, JSON fields may still be added.
