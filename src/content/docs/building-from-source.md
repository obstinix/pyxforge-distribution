---
title: Building from source
summary: The packages and commands for Linux and Windows, and how release files are made.
packages: tools/winpkg, tools/linuxpkg
---
You need Go 1.27.5 or later and a C compiler, because the window is drawn through OpenGL.

## Linux

On Ubuntu or Debian:

```sh
sudo apt-get install gcc libgl1-mesa-dev libx11-dev xorg-dev libwayland-dev libxkbcommon-dev
git clone https://github.com/obstinix/PyxForge.git
cd PyxForge
go build -o pyxforge ./cmd/pyxforge
./pyxforge
```

For building, booting and debugging, also:

```sh
sudo apt-get install nasm gcc binutils make clangd git qemu-system-x86 qemu-utils gdb gdb-multiarch
```

Under WSL, the window needs WSLg.

## Windows

Install Go and a MinGW-w64 GCC, then:

```powershell
git clone https://github.com/obstinix/PyxForge.git
cd PyxForge
go build -o pyxforge.exe ./cmd/pyxforge
```

## A particular release

Check out its tag first, for example the one this documentation is for:

```sh
git checkout v{{documented}}
```

`pyxforge version` then shows the commit it was built from.

## Release files

`go run ./tools/winpkg -version <version>` makes the Windows installer and the portable archive. It needs [Inno Setup 6](https://jrsoftware.org/isinfo.php) as well. It builds each program twice and stops unless both are identical, checks the bundled Git against its pinned SHA-256, and writes the checksums and the SBOM.

`go run ./tools/linuxpkg` makes a Debian package, an archive and, with `-appimage`, an AppImage from a finished Linux build, as the [release](/releases) has them.
