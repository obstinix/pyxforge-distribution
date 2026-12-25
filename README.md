# PyxForge Distribution

[![CI](https://img.shields.io/github/actions/workflow/status/obstinix/pyxforge-distribution/ci.yml?branch=main&label=CI)](https://github.com/obstinix/pyxforge-distribution/actions/workflows/ci.yml)
[![PyxForge](https://img.shields.io/github/v/release/obstinix/PyxForge?label=PyxForge)](https://github.com/obstinix/PyxForge/releases/latest)
[![License: Apache-2.0](https://img.shields.io/github/license/obstinix/pyxforge-distribution)](LICENSE)

The website, release data, release API and install scripts for
[PyxForge](https://github.com/obstinix/PyxForge), a native code editor that builds, boots and debugs
operating systems.

**[Open the website](https://pyxforge.obstinix.workers.dev)** ·
[Download PyxForge](https://pyxforge.obstinix.workers.dev/download) ·
[Documentation](https://pyxforge.obstinix.workers.dev/docs) ·
[What changed](https://pyxforge.obstinix.workers.dev/releases)

The application lives in [obstinix/PyxForge](https://github.com/obstinix/PyxForge). This repository
never builds, hosts or changes PyxForge's binaries: GitHub Releases is the only source of files and
versions, and a file is offered only after it matches its release's `SHA256SUMS`.

## What is here

- **The site** (Astro, static): home, a tour, Explore, download, releases, the documentation, credits and a
  404 page. All text and the download work without JavaScript and without WebGL.
- **The block** on the home page: the logo as a solid of thirty bricks, printed with lines of PyxForge's
  own source. It can be turned, dropped, thrown and rebuilt, and each brick leads to its package.
- **The desk** on the home page: an editor, a terminal and a small 16-bit machine that belong together. A boot
  sector can be changed, assembled and booted in the page, which says that this is a demonstration. Its windows
  have weight: let go, they fall to the foot of the screen and go on working there.
- **The background** of every page: a ship's compass in a heavy sea, drawn in characters that answer the
  pointer. Pyxis is the mariner's compass. The same compass closes every page as an engraving, whose light the
  pointer moves.
- **The search** in the drawer (`Ctrl K` or `/`): what is typed is written across the background in huge
  letters, and every result sends a ripple through them.
- **The graph** in Explore: PyxForge's own source as blocks like the one on the home page. Every slab is a
  file with its real text, a package is a stack of them, and pointing at one draws its imports. With gravity on
  they fall in a heap.
- **The documentation**: guides by hand, reference lists generated from PyxForge's source, and output
  recorded from the released program.
- **The release data** (`src/data/releases.json`): PyxForge's published releases, validated. The pages offer what
  the newest one has, for Windows and for Linux, and list the ones before it.
- **The release API** (`/api/v1`, a Cloudflare Worker). The pages do not use it.
- **The install scripts** `public/install.ps1` and `public/install.sh`. The site does not mention them.

## Working on it

Needs Node.js 22.23.4 or newer.

```sh
npm ci
npm run dev          # the pages, with hot reload
npm run build        # dist/, with dist/_headers (a security policy with inline-script hashes)
npx astro preview    # the finished pages on http://localhost:4321
npm test
npm run typecheck
```

When a new PyxForge is released, `releases.yml` updates the release data by itself. The documentation and
the graph describe the release they were made from and say so.

### After a release of PyxForge

1. `npm run snapshot` takes the release over; it is offered only when its files match its checksums.
2. Make the graph, the block's print, the reference, the recorded output and the pictures again from its tag. The
   commands are in [Development](docs/DEVELOPMENT.md#the-documentation-and-the-graph).
3. Read the guides in `src/content/docs` against the changelog.
4. `npm test`, `npm run typecheck`, `npm run build`, and look at the pages before they go online.

## Layout

```text
src/
  pages/, layouts/, components/   the site
  content/docs/                   the documentation, one Markdown file per topic
  block/                          the block on the home page: its shape, its print, the weight of boxes in space
  desk/                           the windows on the home page: editor, terminal, machine
  graph/                          the 3D graph: data to printed blocks, camera, springs, page
  engraving/                      the picture in the footer: a solid, and the lines that are laid on it
  gl/                             the characters the graph and the background are drawn with
  physics/                        a solver for boxes that fall, stack and rest, and the windows that do
  panels/                         the small machine: assembler, processor, files, shell; the one beside the tutorial
  ui/                             the background, the drawer and its search, copying, enlarging pictures
  lib/                            releases, links, Markdown, what documentation pages can ask for
  data/                           generated: releases, graph, block, reference, recorded output
  assets/                         fonts, marks, the background's pictures, pictures of the app
  worker/                         the Cloudflare Worker: static files and /api/v1
public/                           install scripts
scripts/                          what makes src/data, the background and the answers of NASM and QEMU that the
                                  tests compare with; the security policy, a check of dist/
tests/                            vitest suites; install/ tests the install scripts
docs/                             architecture, development, security
```

## Rules for content

- Every claim can be checked in PyxForge's repository or in a release. No invented users, numbers or
  quotes.
- No page carries a version, date, size, hash or file address of its own: they come from the data.
- What exists as a list in PyxForge's code is generated, never typed.
- Simulated things say so.

## Rules for the look

- Six colours, all from the logo. Crimson is for the one main action and the text cursor. The eight colours of
  the graph's parts stay on Explore, the colours of syntax in code.
- Buttons are blocks: solid for the one main action of a page, an outline for the next one. Everything else is a
  text link.
- A window is a black sheet with its title on a tab. Files, what programs print, pictures of the app and tools
  are windows. Plain text is not put in a box.
- Code and file names are in PF Source, everything that is read in Atkinson Hyperlegible Next, headlines in
  PF Display.
- Movement answers something the visitor did. Three things move by themselves: the background, very slowly, the
  block, by a few degrees, and the search control, which types examples until somebody points at it.

More in [Architecture](docs/ARCHITECTURE.md), [Development](docs/DEVELOPMENT.md) and
[Security](docs/SECURITY.md).

## Deployment

The site is at https://pyxforge.obstinix.workers.dev. One Worker, `pyxforge`, serves `dist/` and `/api/*`
(`wrangler.jsonc`). The Worker's name is the first part of the address: with another name a deploy goes
somewhere else, and the live site stays as it was.

Cloudflare is connected to this repository: it builds every push to `main` and puts it online (the check
"Workers Builds: pyxforge" on the commit). So a push to `main` is a deploy. By hand it is:

```sh
npm run deploy    # needs `npx wrangler login` once
```

The address stands in `astro.config.mjs`. The sitemap, the canonical links and the picture for shared links need
it. For another address, set `PUBLIC_SITE_URL` when building; without its own value the one in the file is used.

The workflow's own deploy step runs only when the repository has the `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID` secrets, and is skipped otherwise.

To serve the site under a sub-path, set `base` in `astro.config.mjs`.

## License

Apache License 2.0, as PyxForge. The fonts in `src/assets/fonts` are under the SIL Open Font License, with
their licence files beside them. `src/assets/marks` holds the marks of other projects; its README names their
sources. The block is drawn with [Three.js](https://threejs.org) (MIT).
