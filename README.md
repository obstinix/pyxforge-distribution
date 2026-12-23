# PyxForge Distribution

The website, release data, release API and install scripts for
[PyxForge](https://github.com/obstinix/PyxForge), a native development environment for operating
systems, firmware and other low-level work.

The application lives in [obstinix/PyxForge](https://github.com/obstinix/PyxForge). This repository
never builds, hosts or changes PyxForge's binaries: GitHub Releases is the only source of files and
versions, and a file is offered only after it matches its release's `SHA256SUMS`.

## What is here

- **The site** (Astro, static): home, download, releases, ten documentation topics and a 404 page. All
  content and the download work without JavaScript.
- **Two designs of it**, Surface and Bedrock. The slab at the foot of every page can be hit until the
  page breaks and the other design shows through; there is a plain switch as well.
- **The release data** (`src/data/releases.json`): PyxForge's published releases, validated.
- **The release API** (`/api/v1`, a Cloudflare Worker): versioned JSON about releases, channels, files
  and checksums. The pages do not use it.
- **The install scripts**: `public/install.ps1` installs a release on Windows after checking it.
  `public/install.sh` says that no Linux package is published and shows how to build from source; it
  installs one once a release has it. The site offers the direct download and does not link them.

## Working on it

Needs Node.js 22.23.4 or newer.

```sh
npm ci
npm run dev          # the pages with hot reload
npm run build        # dist/, with dist/_headers (a security policy with inline-script hashes)
npx astro preview    # serve the finished pages on http://localhost:4321
npm test
npm run typecheck
```

| Command | What it does |
|---|---|
| `npm run snapshot` | Read and validate PyxForge's releases into `src/data/releases.json` (`GITHUB_TOKEN` optional) |
| `npm run preview` | Build, then serve the site and the API with wrangler on http://localhost:8787 |
| `npm run deploy` | Build and deploy with wrangler (needs Cloudflare credentials) |

## Layout

```text
src/
  pages/            the site
  content/docs/     the documentation, one Markdown file per topic
  layouts/          the page shell
  components/       bar and drawer, footer, download link, screenshots
  fx/               fracture, shatter, 3D block, character canvases, hover grain
  scripts/          drawer, copy buttons, screenshot dialog, home page
  lib/              releases, site data, links, Markdown, the four beds
  assets/identity/  provisional website identity
  assets/fonts/     subset fonts with their licences
  worker/           the Cloudflare Worker: static assets and /api/v1
  data/             releases.json (validated snapshot)
public/             install scripts
scripts/            snapshot, postbuild (security policy), dist check
tests/              vitest suites with fixtures from the published releases; install/ tests the scripts
docs/               architecture, development, security
```

## Content rules

- Every claim can be checked in PyxForge's repository or in a release. No invented users, numbers,
  quotes or comparisons.
- No page carries its own version, date, size, hash or file address: they come from the release data.
- Only the Windows x64 installer is offered. Linux is built from source; macOS is not supported.
- The wordmark, icon and colours are provisional and belong to this website only.

More in [Architecture](docs/ARCHITECTURE.md), [Development](docs/DEVELOPMENT.md) and
[Security](docs/SECURITY.md).

## Deployment

One Worker serves `dist/` and `/api/*` (`wrangler.jsonc`). CI deploys from `main` once the
repository has the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets; until then it skips
the step. No domain is hard-coded: set `PUBLIC_SITE_URL` at build time for canonical links, an
absolute sitemap and absolute picture addresses. To serve the site under a sub-path, set `base` in
`astro.config.mjs`.

## License

Apache License 2.0, as PyxForge. The fonts in `src/assets/fonts` are under the SIL Open Font License,
with their licence files beside them.
