---
title: Notes
summary: Markdown notes that live in your project and link to files, lines and symbols.
packages: notes, ui/mdview
---
{{shot:notes | A note about a boot hang on the left, and its preview with a task list, a quote and a code block on the right | A note and its preview}}

Forge Notes are plain Markdown files in a folder of your project, `notes/` unless [`[notes] dir`](/docs/pyxforge-toml#notes) says otherwise. They are yours to commit, or to read in any other editor.

## Make one

- {{cmd:notes.new}} asks for a name.
- {{cmd:notes.fromSelection}} starts a note with the selected code and a link to where it came from.
- {{cmd:notes.devLog}} opens today's log, `notes/log/` with the date as its name. It starts from `notes/templates/dev-log.md`, which you can edit; `{{date}}` in it becomes the day's date.

## Link to code

| Write | It leads to |
|---|---|
| `[[boot/boot.asm]]` | A file, by its path |
| `[[boot.asm]]` | The same, if only one file has that name |
| `[[boot.asm:28]]` | A line |
| `[[boot.asm#serial_put]]` | A symbol |
| `[[boot-hang]]` | Another note |
| `[[boot.asm:28\|the loop]]` | Any of these, with words of your own |

A symbol is looked up by the language server, or by a text search when there is none; PyxForge says when an answer is approximate. {{cmd:notes.insertLink}} writes a link to the line you are on.

`#words` with a hash sign are tags.

## Read it back

{{cmd:notes.preview}} shows the note as it will look, and follows links when you click them. **Backlinks** in the right sidebar lists the notes that link to the file you are in, so a comment about a tricky line is one click from that line. For a note it also shows links that lead nowhere, and files it names without linking to them.

Notes appear in the [project graph](/docs/project-graph) as well. Nothing in a note is ever run.
