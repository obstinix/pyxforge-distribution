# PyxForge Distribution

The official website, download center, release API and install scripts for
[PyxForge](https://github.com/obstinix/PyxForge), a native development environment for systems work.

- **Website**: home, features, download center, installation guide, release history, documentation,
  architecture and about pages. Static, fast, and readable without JavaScript.
- **Release API** (`/api/v1`): versioned JSON about PyxForge's releases, channels, files and
  checksums, with an update-check endpoint the desktop app can use later.
- **Install scripts**: `install.ps1` (Windows) and `install.sh` (Linux) that install the official
  release files after checking their SHA-256.
- **Release automation**: a workflow that validates every release against its checksums before the
  site will recommend it.

The application itself lives in [obstinix/PyxForge](https://github.com/obstinix/PyxForge). This
repository never builds, hosts or modifies PyxForge's binaries: GitHub Releases is the only source of
files and versions.

## Quick start

Needs Node.js 22.23.4 or newer.

```sh
npm ci
npm test            # release logic and API tests
npm run preview     # build, then serve the site and the API with wrangler on http://localhost:8787
npm run dev         # the pages only, with hot reload (no /api)
```

| Command | What it does |
|---|---|
| `npm run snapshot` | Read and validate PyxForge's releases into `src/data/releases.json` (`GITHUB_TOKEN` optional) |
| `npm run build` | Build the site into `dist/` and write `dist/_headers` (CSP with inline-script hashes) |
| `npm run typecheck` | Type-check the Worker and the pages |
| `npm run deploy` | Build and deploy with wrangler (needs Cloudflare credentials) |
| `npm run og` | Re-render `public/og.png` from the logo |

## Layout

```text
src/
  pages/          the site: index, features, download, install, releases, docs, architecture, about, 404
  components/     Mark, Cmd (copyable commands), InstallTabs, Terminal (recorded session)
  layouts/        Base: head, SEO and Open Graph, header, footer
  styles/         global.css: the design system
  scripts/        client code: site behaviour, the Three.js hero, the terminal player
  lib/            releases.ts (release model, channels, validation), site.ts, markdown.ts
  worker/         the Cloudflare Worker: static assets and /api/v1
  data/           releases.json, the validated snapshot (written by scripts/snapshot.mjs)
public/           install.ps1, install.sh, fonts, favicon, og.png
scripts/          snapshot.mjs, postbuild.mjs, og.mjs
tests/            vitest suites and fixtures taken from the real releases
docs/             architecture, design, development, deployment, security, tooling
.github/workflows ci.yml (tests, script tests on clean runners, deploy), releases.yml (validation)
.claude/skills/   project-local agent skills (see docs/TOOLING.md)
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md): the Worker, the API, caching, channels and validation
- [Design](docs/DESIGN.md): visual identity, type, colour, motion, references
- [Development](docs/DEVELOPMENT.md): working locally and testing the install scripts
- [Deployment](docs/DEPLOYMENT.md): Cloudflare setup, secrets, and the domain, once chosen
- [Security](docs/SECURITY.md): the threat model of the scripts and the site
- [Tooling](docs/TOOLING.md): the agent skills and resources evaluated for this project

## License

Apache License 2.0, as PyxForge. The fonts in `public/fonts` are under the SIL Open Font License
(see the licence files beside them).
