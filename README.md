# PyxForge Distribution

The website, download center, release API and install scripts for
[PyxForge](https://github.com/obstinix/PyxForge), a native development environment built with Go.

The application lives in [obstinix/PyxForge](https://github.com/obstinix/PyxForge). This repository
never builds, hosts or changes PyxForge's binaries: GitHub Releases is the only source of files and
versions, and a file is offered only after it matches its release's `SHA256SUMS`.

## What is here

- **The site** (Astro, static): home, features, download, install, releases, docs, architecture and
  about. Every page reads completely without JavaScript.
- **The home page's 3D** (three.js): PyxForge's mark as a forged anvil, and on it the boot-sector
  example's 512 bytes, one steel cell per byte. Scrolling moves the camera and shows the build, the
  boot and the debugger acting on those bytes; dragging turns the view. Pointing at a cell names its
  address, value and source line, read from NASM's listing.
- **Three working pieces of the product, in HTML**: the editor, build log, emulated machine and
  debugger panels (Terminal Gravity lets a visitor pull them off the page), the command-line
  terminal you can type in, and the Go cards.
- **The release API** (`/api/v1`, a Cloudflare Worker): versioned JSON about releases, channels,
  files and checksums.
- **The install scripts**: `public/install.ps1` (Windows) and `public/install.sh` (Linux).

## Working on it

Needs Node.js 22.23.4 or newer.

```sh
npm ci
npm run dev         # the pages with hot reload, without /api
npm run preview     # build, then serve the site and the API with wrangler on http://localhost:8787
npm test            # release logic, the API, the emulator, the byte map
npm run typecheck   # the Worker and the pages
npm run build       # dist/, with dist/_headers (a CSP with inline-script hashes)
```

| Command | What it does |
|---|---|
| `npm run snapshot` | Read and validate PyxForge's releases into `src/data/releases.json` (`GITHUB_TOKEN` optional) |
| `npm run og` | Re-render `public/og.png` |
| `npm run deploy` | Build and deploy with wrangler (needs Cloudflare credentials) |

The 3D model is built from code in Blender 5:

```sh
blender -b --factory-startup --python scripts/blender/forge.py -- public/models/forge.glb preview.png
```

## Layout

```text
src/
  pages/            the site
  layouts/Base      head, header, footer, status line
  components/       commands, install tabs, release compare, terminal demo, Go packages, the bench panels
  scripts/forge/    the home page's 3D scene
  scripts/          site behaviour, Terminal Gravity, the terminal demo, the bench loader
  lib/              releases, the emulator, the boot sector's bytes and their listing
  worker/           the Cloudflare Worker: static assets and /api/v1
  data/             releases.json (validated snapshot), the boot-sector example's listing
public/             install scripts, fonts, the model, favicon, og.png
scripts/            snapshot, postbuild (CSP), dist check, og image, the Blender model
tests/              vitest suites with fixtures from the published releases
docs/               architecture, development, security, design direction
```

## Documentation

- [Design direction](docs/DIRECTION.md): the references, the critique of the previous site, and why
  the site looks the way it does
- [Architecture](docs/ARCHITECTURE.md): the Worker, the API, caching, channels and validation
- [Development](docs/DEVELOPMENT.md): working locally and testing the install scripts
- [Security](docs/SECURITY.md): the threat model of the scripts and the site

## Content rules

- Every claim is checkable in PyxForge's source or a release. No invented users, numbers,
  testimonials or comparisons with other editors.
- Only Windows x64 pre-releases are published. Linux builds from source; macOS is not supported.
- PyxForge 3.1 is Go and Fyne with cgo for the graphics driver; the 3.0 builds bundled Neovim, which
  3.1 replaced with its own editor.

## Deployment

One Worker serves `dist/` and `/api/*` (`wrangler.jsonc`). CI deploys from `main` once the
repository has the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets; until then it skips
the step. No custom domain is configured and none is hard-coded: set `PUBLIC_SITE_URL` at build time
once one is chosen, for canonical links and an absolute sitemap.

## License

Apache License 2.0, as PyxForge. The fonts in `public/fonts` are under the SIL Open Font License,
with their licence files beside them.
