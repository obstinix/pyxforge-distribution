---
title: How the graph is built
summary: Reading files for what they state, resolving names, and placing the points.
packages: graph, outline
---
{{diagram:graph}}

## Reading

PyxForge walks the project, up to 20,000 files, and leaves out version control, dependencies and build output. For each kind of file a small parser reads the lines that state a reference: an `#include`, an `import`, a `mod`, a Markdown link, an `INPUT` in a linker script.

It is text that is read, and no program is run. So the graph works for a project that does not build, or whose toolchain is not installed.

## Resolving

A name has to become a file. `#include "vga.h"` is looked for beside the file first, and then in the `-I` folders of the build steps in [pyxforge.toml](/docs/pyxforge-toml). A Go import has to be a package of the project's own module. A `[[note link]]` may be a path or a name only one file has.

What cannot be resolved is kept in a list and never guessed: a system header, for instance, is no file of your project.

## Symbols

With **Symbols** on, functions, types and labels become points as well, and calls between files become links. They come from patterns for each language, not from a compiler, so a macro that defines a function is not seen. A project has many more symbols than files, so this is off at first.

## Placing

Every point pushes the others away, every link pulls its two ends together, and everything is drawn a little to the middle. Above 500 points the pushing is approximated with a quadtree, which keeps large projects quick. The layout runs beside the window and hands it copies of the positions.

It starts from the same arrangement every time, so the same project looks the same tomorrow. Points are sized by PageRank: a header that many important files include is large.

## Staying current

When files change, only those files are read again.

## The graph on this site

The [Explore](/explore) page uses PyxForge's own source at the commit of the release. Its points are Go packages, read by `go list`, and its characters are the real text of their files.
