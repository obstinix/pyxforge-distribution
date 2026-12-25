---
title: Looking inside binaries
summary: Hex, a map of the boot sector, ELF headers and symbols, and disassembly.
packages: inspect, ui/hexview
---
{{shot:hex | boot.bin open in the hex view, with the boot-sector map beside it showing code, padding and signature | A boot sector, byte by byte}}

## In the window

A binary file opens as bytes in a tab of its own. Go to an address in hex, or search for bytes (`55 aa`) or text (`"boot"`). The value under the cursor is shown as integers and floats of every size. Only the rows on the screen are read, so a disk image of many gigabytes opens at once. **Open as text (read-only)** shows it in the editor instead.

## The boot-sector map

The map colours the first 512 bytes by what they are:

- the boot signature, green when it is `55 aa` and red when not;
- the jump, the OEM name and the parameter blocks of a FAT volume;
- the disk signature and partition table of an MBR;
- zero padding, with how many bytes are free;
- code and data, which look the same without symbols, so they are one region.

Zeros and the signature are certain. The other regions match a known layout, which bytes can also do by chance, and the map says so.

## From the command line

{{run:inspect-disasm}}

For an ELF file, `pyxforge inspect` prints the header, the segments and sections, and the symbols, and says whether it has a Multiboot header. `--arch` sets how code is decoded and `--base` the address it is loaded at. `--json` gives [the same to a program](/docs/json-output).

Windows programs are recognised, but not taken apart.
