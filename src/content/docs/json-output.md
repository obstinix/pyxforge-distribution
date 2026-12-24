---
title: JSON output
summary: The machine-readable form of build, info, inspect, doctor, toolchains and version.
packages: cli, build, inspect
---
Seven commands take `--json`. They print one JSON value and nothing else on standard output, and end with the same [exit status](/docs/cli#exit-status) as without it. This is the way to use PyxForge from a script; see also [Integration](/docs/integration).

These examples were recorded from the released program.

## version

`pyxforge version --json`

{{json:version-json}}

## build

`pyxforge build --json` prints when the build has ended.

{{json:build-json}}

| Field | What it holds |
|---|---|
| `ok` | Whether every step worked |
| `steps` | One entry for each step that ran, in order |
| `steps[].path` | The tool that was used |
| `steps[].dir` | The folder it ran in |
| `steps[].output` | Everything it printed |
| `steps[].duration_ns` | How long it took, in nanoseconds |
| `steps[].diagnostics` | The errors and warnings found in the output, or `null` |

## build --list

{{json:build-list-json}}

`target` is true for the steps a plain `pyxforge build` builds.

## info

{{json:info-json}}

`qemu` and `gdb` are left out when the project has no such table.

## inspect

`pyxforge inspect build/boot.bin --disasm --json`

{{json:inspect-json}}

Offsets and addresses are decimal numbers.

## doctor

{{json:doctor-json}}

`missingRequired` counts the tools that are missing and not optional. It decides the exit status.

## toolchains

{{json:toolchains-json}}
