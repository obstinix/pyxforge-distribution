---
title: Security
summary: How to report a problem, how releases are protected, and what PyxForge promises.
packages: managed, askpass, proc
---
## Report a vulnerability

Please do not open a public issue. Write to [@obstinix](https://github.com/obstinix) through the contact on that profile, with the version (`pyxforge version`), your system, and the steps or the file that show the problem. You should have an answer within a week.

The latest release gets security fixes.

## What matters most

- A project, file or repository that makes PyxForge run code before you [trusted](/docs/trust) its folder.
- A path that leaves the project where PyxForge promises to stay inside it.
- A toolchain or an update installed without its checksum being checked.
- A file, or output from a terminal, a debugger or QEMU, that crashes or hangs PyxForge.

Problems in compilers, QEMU, GDB, Git and language servers belong to those projects.

## Release files

Each release has SHA-256 sums, a list of what is in it (an SPDX SBOM), and signed build provenance:

```powershell
gh attestation verify {{file}} --repo obstinix/PyxForge
```

The programs are built twice, and the release stops unless both builds are the same byte for byte. The C compiler and the bundled Git are pinned by SHA-256. The installer is [not code-signed yet](/docs/installation#when-windows-asks).

## Inside the program

- Downloads are pinned to a version and checked against their publisher's SHA-256 before they are unpacked.
- The debugging port of a guest is open to this computer only.
- Questions from Git for a password are answered in the window, over a local connection that needs a one-time token. The answers are not kept.
