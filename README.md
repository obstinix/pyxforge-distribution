# PyxForge Distribution

The website, release data, release API and install scripts for
[PyxForge](https://github.com/obstinix/PyxForge), a native code editor that builds, boots and debugs
operating systems.

The application lives in [obstinix/PyxForge](https://github.com/obstinix/PyxForge). This repository
never builds, hosts or changes PyxForge's binaries: GitHub Releases is the only source of files and
versions, and a file is offered only after it matches its release's `SHA256SUMS`.

## What is here

- **The site** (Astro, static): home, Explore, download, releases, the documentation and a 404 page. All
  text and the download work without JavaScript and without WebGL.
- **The graph**: PyxForge's own source, drawn in characters in 3D. Every sheet is a file, every string
  between two packages is an import, and the text on them is real.
- **Two designs**, Source and Binary. Strike the page four times and it breaks into the other one; there
  is a plain switch as well.
- **The documentation**: guides by hand, reference lists generated from PyxForge's source, and output
  recorded from the released program.
- **The release data** (`src/data/releases.json`): PyxForge's published releases, validated.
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
the graph describe the release they were made from and say so; [Development](docs/DEVELOPMENT.md) has the
three commands that make them again.

## Layout

```text
src/
  pages/, layouts/, components/   the site; components/panels are the working panels
  content/docs/                   the documentation, one Markdown file per topic
  graph/                          the 3D graph: data to characters, camera, weight, page
  gl/                             the character renderer it is drawn with
  physics/                        loose panels: bodies, collisions, dragging
  theme/                          the glass: cracks, shards, the picture of the page
  panels/                         the boot sector's emulator and the panels that show it
  ui/                             controls, command palette, copying, page change
  lib/                            releases, links, Markdown, what documentation pages can ask for
  data/                           generated: releases, graph, reference, recorded output
  worker/                         the Cloudflare Worker: static files and /api/v1
public/                           install scripts
scripts/                          what makes src/data, the security policy, a check of dist/
tests/                            vitest suites; install/ tests the install scripts
docs/                             architecture, development, security
```

## Rules for content

- Every claim can be checked in PyxForge's repository or in a release. No invented users, numbers or
  quotes.
- No page carries a version, date, size, hash or file address of its own: they come from the data.
- What exists as a list in PyxForge's code is generated, never typed.
- Simulated things say so: the panels on the home page are a demonstration.

More in [Architecture](docs/ARCHITECTURE.md), [Development](docs/DEVELOPMENT.md) and
[Security](docs/SECURITY.md).

## Deployment

One Worker serves `dist/` and `/api/*` (`wrangler.jsonc`). CI deploys from `main` once the repository has
the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets; until then it skips the step. No domain is
hard-coded: set `PUBLIC_SITE_URL` at build time for canonical links, the sitemap and absolute picture
addresses. To serve the site under a sub-path, set `base` in `astro.config.mjs`.

## License

Apache License 2.0, as PyxForge. The fonts in `src/assets/fonts` are under the SIL Open Font License, with
their licence files beside them.
