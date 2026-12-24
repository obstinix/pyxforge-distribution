---
title: The project graph
summary: Your project's files as a graph of what includes, imports, calls and links to what.
packages: graph, ui/graphview
---
{{shot:graph | The graph of a project's files, with the most used ones named and a colour for each folder | The graph of PyxForge itself}}

{{cmd:view.graph}} draws every file of the project as a point and every reference between two files as a line. The graph on this site's [Explore](/explore) page is made from the same kind of data, by package.

## What makes a link

| Files | Links |
|---|---|
| C and C++ | `#include` |
| Assembly | `%include` |
| Go | Imports of packages in the project |
| Rust | `mod`, and `use crate::` |
| Python | `import` and `from` |
| JavaScript and TypeScript | `import` and `require` of files in the project |
| Markdown | Links and `[[note links]]` |
| Linker scripts | Input files, objects and the entry point |

With **Symbols** on, definitions become points too, with the calls between them. [How it is built](/docs/how-the-graph-works) has the details.

## Moving around

| | |
|---|---|
| Wheel | Zoom around the pointer |
| Drag the background | Move |
| Drag a point | Move it and pin it there; a double click lets go |
| Click a point | Open the file. `Ctrl` and a click opens it in another group |
| `Tab`, `Shift+Tab` | Go through the points, most linked first |
| `+`, `-`, `0` | Zoom, and fit everything |

The controls panel has filters, colour groups, the forces of the layout, and saved views. Points can be coloured by folder, by extension, by cluster or by your own queries.

## The local graph

{{cmd:view.localGraph}} shows only the file you are in and what is one, two or three links away. It follows you from file to file.

## Limits

The graph reads up to 20,000 files. It leaves out folders such as `.git`, `node_modules`, `target`, `vendor`, `build` and `dist`, and any whose name starts with a dot.
