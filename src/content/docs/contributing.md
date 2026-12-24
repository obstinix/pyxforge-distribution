---
title: Contributing
summary: Building, testing, and what to keep in mind before a pull request.
packages: tools/forbidcheck, tools/testsummary, tools/snapshot
---
Bug reports and pull requests are welcome. The [contributing guide](https://github.com/obstinix/PyxForge/blob/main/CONTRIBUTING.md) in the repository is the one that counts; this is the short form.

## Before you start

```sh
git config core.hooksPath .githooks
go build ./cmd/pyxforge
go test ./...
```

The hooks check formatting and look for secrets before each commit.

## Before a pull request

Run what the project's CI runs:

```sh
go run ./tools/forbidcheck
gofmt -l .
go vet ./...
staticcheck ./...
go test -race ./...
go test -count=1 ./...
```

Many tests use the real tools: language servers, shells, Git, QEMU, GDB, NASM and compilers. One whose tool is missing is skipped, and `go test -json ./... | go run ./tools/testsummary` lists those.

`go run ./tools/snapshot -only <name>` draws parts of the interface to PNG files, which helps when you change how something looks. The pictures on this site were made with it.

## What holds the project together

- No web technology in the app: no HTML, CSS, JavaScript or web view.
- It works offline. Whatever uses the network is something the user asked for.
- Opening a project runs nothing from it.
- Every action is a command, so that the palette and the keyboard reach it.
- Colours and sizes come from `internal/ui/theme`.

## Commits

One change for each commit, with a [Conventional Commits](https://www.conventionalcommits.org) title such as `fix(editor): keep the selection after undo`. Say why in the body when it is not obvious.

## This website

The site has [its own repository](https://github.com/obstinix/pyxforge-distribution). Mistakes in the documentation can be reported in either.
