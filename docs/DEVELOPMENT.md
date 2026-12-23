# Development

## Setup

Node.js 22.23.4 or newer (Astro 7.4's minimum), then `npm ci`.

- `npm run build`, then `npx astro preview`, serves the finished pages on http://localhost:4321
  without any server code. The security policy in `dist/_headers` is not applied there.
- `npm run preview` builds and runs the real Worker locally (`wrangler dev`, port 8787): pages and
  `/api/v1`, reading live from GitHub. Nothing needs a Cloudflare account.
- `npm run dev` runs Astro alone with hot reload; `/api` is absent and the pages use the snapshot.

Rebuild (`npm run build`) after changing pages; `wrangler dev` serves `dist/`.

## Release data

`npm run snapshot` refreshes `src/data/releases.json` from GitHub and validates every release.
Commit it when it changes. CI's `releases.yml` does this automatically. `--offline` keeps the
current file; `--strict` exits 2 if any release fails validation.

## Tests

`npm test` runs `tests/releases.test.ts` (versions, channels, asset classification, validation,
update selection, against the real releases and their real `SHA256SUMS`), `tests/fracture.test.ts`
(the mosaic closes and cracks stay connected), `tests/docs.test.ts` (the documentation's links) and
`tests/worker.test.ts` (every route, parameter validation, caching, rate-limit and outage fallbacks,
tamper detection), with a fixed snapshot so that a new release cannot break them.

## Testing the install scripts

The scripts accept two variables for testing only:

| Variable | Effect |
|---|---|
| `PYXFORGE_GITHUB_API` | where release data comes from (default `https://api.github.com`) |
| `PYXFORGE_DOWNLOAD_BASE` | `install.sh` only: where files come from (default the GitHub release URL) |

Against the real releases (today only Windows files exist):

```powershell
.\public\install.ps1 -Channel beta -Check
.\public\install.ps1 -Channel beta -DownloadOnly
.\public\install.ps1 -Channel beta -Portable -InstallDir $env:TEMP\pf; .\public\install.ps1 -Portable -Uninstall -InstallDir $env:TEMP\pf
```

Linux, with real packages built by PyxForge's own packager and a stub GitHub (WSL or any Linux):

```sh
# in a PyxForge checkout
go build -trimpath -ldflags "-X github.com/obstinix/PyxForge/internal/buildinfo.Version=3.1.0-beta.1" -o /tmp/pyxforge ./cmd/pyxforge
go run ./tools/linuxpkg -version 3.1.0-beta.1 -binary /tmp/pyxforge -out /tmp/stub/dl/v3.1.0-beta.1
# write /tmp/stub/repos/obstinix/PyxForge/releases: a JSON list with tag_name, draft, prerelease, published_at
cd /tmp/stub && python3 -m http.server 8799 &
HOME=$(mktemp -d) PYXFORGE_GITHUB_API=http://127.0.0.1:8799 PYXFORGE_DOWNLOAD_BASE=http://127.0.0.1:8799/dl sh install.sh --channel beta
```

CI runs both scripts for real on clean `ubuntu-latest` and `windows-latest` runners
(`.github/workflows/ci.yml`), including a full silent install and uninstall on Windows.
