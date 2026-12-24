---
title: Building
summary: Build steps from pyxforge.toml, in order, with every error one click from its line.
packages: build, config
---
## A build step

A project's build is a list of steps, called profiles, in [pyxforge.toml](/docs/pyxforge-toml). Each one runs one program:

```toml
[profiles.bootloader]
tool = "nasm"
args = ["-f", "bin", "boot.asm", "-o", "../build/boot.bin"]
source_dir = "boot"

[profiles.kernel]
tool = "make"
args = ["all"]
depends_on = ["bootloader"]
```

{{key:build.run}} builds the steps nothing else depends on, after everything they need. {{cmd:build.profile}} builds one you pick, and {{cmd:build.stop}} stops. The first tool that fails ends the build.

Arguments go to the tool as they are written, never through a shell. So `*.c` is not expanded and `&&` does nothing. For that, call `make` or a script.

## Problems

{{shot:tour-problems | A C file with an undeclared name and a missing semicolon, both underlined, and the Problems panel listing them | The compiler and clangd agree}}

Errors and warnings from a build are listed in Problems, beside those of the language servers, and underlined in the editor. {{key:problems.next}} and {{key:problems.previous}} go through them.

PyxForge reads these:

- text in the forms of GCC, Clang, NASM, `ld`, rustc, MSVC and MSBuild;
- GCC's `-fdiagnostics-format=json`, and SARIF from GCC and Clang;
- Cargo's `--message-format=json`.

A message without a line, such as one from the linker, is listed under the tool's name.

{{run:broken}}

## From the command line

`pyxforge build` does the same and ends with exit status 1 when it fails, so it works in a script or in CI. `--list` shows the steps, and `--json` prints [a result to read by machine](/docs/json-output).

## Safety

Builds run only in a folder you [trust](/docs/trust). `source_dir` and `output_dir` have to lie inside the project, also after symbolic links are followed. A step that points elsewhere is refused before anything runs.
