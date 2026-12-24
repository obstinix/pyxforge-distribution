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

## The documentation and the graph

After a PyxForge release, make them again on Windows, with Go, a C compiler, NASM and QEMU:

```sh
git clone --branch v<version> https://github.com/obstinix/PyxForge.git ../app
(cd ../app && go build -o ../pyxforge.exe ./cmd/pyxforge)          # with symbols, for the machine code
node scripts/graph.mjs ../app ../pyxforge.exe
node scripts/reference.mjs ../app
node scripts/capture.mjs <app folder> <work folder> <tools folder>  # the released program's own output
node scripts/pictures.mjs ../PyxForge ../pictures                   # the pictures of the app
```

The head of each script says what it needs. A new package has to be given a part of the work in
`scripts/graph.mjs`, and a new key of `pyxforge.toml` a description in `src/lib/config-keys.ts`; both stop
with a message until that is done. The pictures in `src/assets/shots` come from PyxForge's own
`tools/snapshot`, once in Smoked Kraft with the crimson accent and once in Pure Black with amber; their
scenes are in `scripts/pictures`. When the window of the first screen changes, measure its terminal again
for `PICTURES` in `src/graph/home.ts`.

The pictures in `src/assets/still` stand in where the graph cannot be drawn. To make one, open the page in
a window as large as the picture, let the graph arrive, and run
`graph.scene.screen = null; graph.scene.draw(); graph.canvas.toDataURL()` in the console.

## Tests

`npm test` runs all of these:

| File | What it checks |
|---|---|
| `releases.test.ts`, `worker.test.ts` | Versions, channels, validation and updates against real releases and their `SHA256SUMS`; every API route, its limits and its fallbacks |
| `docs.test.ts` | Links, pictures, and that pages, lists and settings match the generated data |
| `bodies.test.ts` | Panels fall, stack, stay in the window and come to rest |
| `fracture.test.ts` | The pieces cover the page, and every crack is connected to the blow |
| `emu86.test.ts`, `sector.test.ts` | The boot sector's bytes against NASM's listing, what they do, and what a sector somebody typed over does |
| `commands.test.ts` | Windows paths in commands that can be copied |

## Testing the install scripts

The scripts accept two variables for testing only:

| Variable | Effect |
|---|---|
| `PYXFORGE_GITHUB_API` | where release data comes from (default `https://api.github.com`) |
| `PYXFORGE_DOWNLOAD_BASE` | `install.sh` only: where files come from (default the GitHub release URL) |

Neither test installs PyxForge on your machine:

```powershell
powershell -ExecutionPolicy Bypass -File tests\install\install-ps1.ps1   # -Check and -DownloadOnly
```

```sh
sh tests/install/install-sh.sh   # Linux; a stand-in package in a throwaway home folder
```

They run against the real releases and against `tests/install/stub-github.mjs`, a local stand-in for
GitHub with the old file names, a stable release, files that must be refused, and a Linux package.
`tests/install/channels.mjs` reads which channels have a release, so the expectations follow GitHub.

CI runs both scripts for real on clean `ubuntu-latest` and `windows-latest` runners
(`.github/workflows/ci.yml`), including a full silent install and uninstall on Windows.
