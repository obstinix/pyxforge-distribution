# Architecture

## Overview

```text
PyxForge repo ──tag──▶ release-windows.yml ──▶ GitHub Releases (files, SHA256SUMS, digests, notes)
                                                     │
              ┌──────────────────────────────────────┼─────────────────────────────┐
              ▼                                      ▼                             ▼
   releases.yml (every 3 h,               Cloudflare Worker                install.ps1 / install.sh
   on dispatch, by hand):                 ├─ static site (dist/)           read GitHub directly and
   validate → snapshot →                  └─ /api/v1 (edge-cached GitHub   verify every file themselves
   commit → test → deploy                    data, snapshot fallback)
```

## Decisions

**One Worker with static assets, not Pages + Functions.** Cloudflare points new projects at Workers
with static assets. The Worker runs first only for `/api/*` (`run_worker_first`); every other request
is a static file. One config (`wrangler.jsonc`), one deploy, one origin, no CORS for the site.

**No database, queue or auth.** Release data is public and small. Three layers keep it available:
1. an in-isolate copy (30 s),
2. the Cache API: a fresh copy (`RELEASES_TTL`, 300 s) and a last-good copy (7 days),
3. `src/data/releases.json`, the validated snapshot bundled at build time.

GitHub's anonymous limit (60 requests an hour per IP) is therefore never reached in normal traffic;
an optional `GITHUB_TOKEN` secret raises it to 5,000. When GitHub fails, answers say
`"source": "stale-cache" | "snapshot"` and `"stale": true`, with a shorter browser cache.

**Static-first pages.** Every page is prerendered and complete without JavaScript, and the pages never
call `/api/v1`. The background, the block, the graph and the engraving load after the page is ready, and only on
a graphics card with WebGL2; everywhere else pictures of them stand in, in the same places. See
[The website](#the-website).

**Relative URLs.** The site is at https://pyxforge.obstinix.workers.dev, but no page and no code names it:
`PUBLIC_SITE_URL` (build time) enables canonical links, the sitemap and absolute Open Graph URLs. Every internal address goes
through `to()` in `src/lib/url.ts`, so a sub-path needs only `base` in `astro.config.mjs`.

## The website

| Part | Where | Notes |
|---|---|---|
| The look | `src/styles/tokens.css`, `controls.css` | Six colours, taken from the logo. Buttons are blocks: one solid for the one main action, an outline for the next; everything else is a text link. Windows (`.win`) are sheets with their title on a tab, and hold files, output, pictures and tools, never plain text. The colours of the eight parts belong to Explore, those of syntax to code. The rules are in the [README](../README.md#rules-for-the-look) |
| The background | `src/ui/ascii.ts`, `src/assets/art/` | One canvas behind every page. A picture (made by `scripts/art`) is read once for each cell of about 9 × 16 pixels, then a character is chosen for the cell: by its shape where there is an edge, by how much ink it has where there is none. At rest it is dark and moves slowly; near the pointer it lights up, in the middle it inverts, and the light trails behind. `body[data-art='quiet']` dims it behind long texts. `[data-on-art]` marks words that lie on it: no light goes under them. It draws about 14 pictures a second at rest, all of them while something answers, and none in a hidden tab |
| The engraving | `src/engraving/`, `src/components/Foot.astro` | The end of every page: the compass and the sea of the background as an engraving. `scene.ts` builds the same solid from the same numbers as `scripts/art/compass.py`, and lays a line coordinate on every surface: round the rims, across the rings, along the points of the rose; on the sea the lines follow the waves. `engraving.ts` draws a line wherever that coordinate is a whole number, thicker the more light falls there, and thins out every second one where they would crowd together. The light is a moon that follows the pointer, and the compass throws a shadow. It is loaded when somebody comes near, draws only while the light moves, and needs no library |
| The block | `src/block/` | The logo as a solid: the intersection of a P and an F on a grid of 4 × 6 × 4 is thirty bricks (`shape.ts`). `material.ts` prints them in the shader, one character a cell, so they are sharp from any distance; `fall.ts` is the weight of boxes in space, without DOM; `block.ts` ties both to the page. Drawn with Three.js, which only the home page loads, and only after its words and its download are there |
| The drawer | `src/ui/drawer.ts`, `outline.ts`, `spring.ts`, `src/components/Bar.astro` | The tab at the top and the sheet it grows into are one line (`outline.ts`), moved by springs that can be caught half way. It holds the pages, or the search (`find.ts`). Without JavaScript it is a list of links |
| Characters | `src/gl/` | `atlas.ts` draws PF Source into a texture; `gl.ts` is the little WebGL2 and matrix code that the graph and the background need. No library |
| The graph | `src/graph/` | PyxForge's own source, in the light and the materials of the block: a file is a slab with a printed front, its side has the colour of its part of the work, its top the dark shade of that colour. `build.ts` says where each slab stands and packs about 140,000 characters into 8 bytes each; `shaders.ts` prints them as lines of grey from afar and as characters close by; `scene.ts` draws and moves the camera, and puts at most eight names where they cover nothing; `sim.ts` is the weight: springs, or with gravity on the boxes of `src/block/fall.ts`; `view.ts` ties it to the page and stops drawing when all has come to rest. Imports are drawn only for the package that is pointed at. `explore.ts` names the eight parts while the whole is seen. `beside.ts` puts a small one, without colours, on documentation pages and beside the release notes, looking at the packages a text is about; on small screens a flat map stands there (`Map.astro`) |
| The desk | `src/components/Desk.astro`, `src/desk/`, `src/lib/desk.ts` | An editor, a terminal and a machine: three views of one boot sector. The page has all of it as text and as a picture, made when the site is built by the code that goes on with it in the browser, so nothing moves when it comes alive. That code is loaded when somebody comes near. `editor.ts` is a text box with its coloured text under it, `terminal.ts` has an unseen text box where its cursor is, `view.ts` is the screen and the keyboard |
| Windows with weight | `src/physics/bodies.ts`, `loose.ts` | A solver for flat boxes (contacts, friction, stacking, sleep) without DOM, and the windows that use it. A window keeps its place in the document and only becomes `position: fixed`, so it stays what it was: it falls, straightens itself, lies on whole pixels, and can be typed into. Windows that do not fit on each other stand like cards in a box, those with lower tabs in front |
| The logo | `src/components/Logo.astro`, `public/favicon.*`, `src/assets/identity/` | One block that is a P from the left and an F from the right. The bar has the drawing for small sizes |
| The small machine | `src/panels/` | `i8086.ts` is one table of the instructions of an 80186. The assembler (`asm86.ts`, a part of NASM with its words), the disassembler and the processor (`emu86.ts`, with a small BIOS) all read it. `machine.ts` is the machine that the windows show, `screen.ts` and `vgafont.ts` its text screen in the font of the video BIOS that QEMU ships. `files.ts` holds the files in memory, `project.ts` does what `pyxforge build`, `run` and `inspect` do and says it in the words of the released program, `shell.ts` is the shell. Every other `pyxforge` command answers from `cli.json`. What the machine or its assembler cannot do, it says. `follow.ts` and `vga.ts` show the tutorial's sector beside the text, as it is at the step being read |
| The marks | `src/assets/marks/`, `src/components/Mark.astro`, `Built.astro`, `src/ui/marks.ts` | The logos of other projects from their published files; the README there names the sources, and what Go's rules ask for. The Go logo is the published file itself, still, in a row of its own. Fyne's puts itself together when it comes into view. It exists as a picture only: `scripts/marks.py` finds the outlines of its thirty-six parts, and the page moves the picture itself, cut along them |
| Search | `src/lib/search-index.ts`, `src/ui/search.ts`, `find.ts`, `writing.ts`, `hint.ts` | One JSON file made at build time: the pages with the words they use, their parts, and the app's commands, shortcuts, settings and packages. It is loaded when somebody points at the search or opens it. `search.ts` says how well an entry answers, `find.ts` is the line in the drawer. While somebody searches, the page makes room: `writing.ts` sets the text in huge letters on the cells of the background, each cell on its own way from one text to the next, and every new result sends a ripple through them. Without WebGL the page stays where it is. `hint.ts` lets the search control type a few real searches by itself, until somebody points at it. The 404 page uses the same file to find what comes closest |
| Documentation | `src/content/docs`, `src/lib/docs.ts`, `src/lib/blocks.ts` | Markdown with `{{...}}` for generated lists, recorded output, pictures and diagrams. Asking for something that does not exist fails the build |

Reduced motion is a version of its own: the background is one still picture, the block turns and falls in one
step, the camera cuts, a window is at the foot of the screen at once, the light of the engraving stays where it
is, and nothing moves by itself.

### Generated data

| File | Made by | From |
|---|---|---|
| `graph.json`, `sheets.json` | `scripts/graph.mjs` | The packages and files of a checkout |
| `block.json` | `scripts/block.mjs` | `sheets.json`: for each brick a file, and the lines of it that are printed on the brick |
| `reference.json` | `scripts/reference.mjs` | A small Go program laid over a checkout with `-overlay`, so it can read PyxForge's internal packages |
| `cli.json` | `scripts/capture.mjs` | The released program, run on Windows |
| `releases.json` | `scripts/snapshot.mjs` | GitHub Releases |

The first four name the commit they were made from, and tests keep them together. CI makes the graph
and the reference again from that release and fails when they differ.

## Channels

| Channel | Rule | Example |
|---|---|---|
| stable | no pre-release suffix and not marked pre-release on GitHub | `v3.1.0` |
| beta | any other suffix (`alpha`, `beta`, `rc` …), or a plain version marked pre-release | `v3.0.0-rc.2` |
| dev | suffix starting `dev` or `nightly` | `v3.0.0-dev.9237c75` |

Channels never mix: `/releases/stable` never returns a beta. "Latest" (what the site recommends)
is the newest verified stable, else the newest verified beta, never a dev build. Within a channel the
newest is the most recently published release, since dev versions (`-dev.<commit>`) do not order.

## Validation

`scripts/snapshot.mjs` (run by `releases.yml`) checks each published release:

- each installable package (installer, portable, msix, deb, AppImage) is listed in a `SHA256SUMS*.txt`
  with the same digest GitHub reports; standalone programs not in the list must have a GitHub digest
  and are labelled "GitHub digest only";
- every listed file is attached; the release has at least one package; a stable version is not
  marked pre-release.

Passing releases get `verified: true`. The Worker carries that to live data only when the live
release has *exactly* the files and digests that were validated (`applyVerification`), so a release
published or changed since the last run is listed but never recommended, offered by the
website's download buttons, or offered as an update until validation runs again.

The script also stores the version's section of the application's `CHANGELOG.md`, which the releases
page shows. It takes the file from `main`, so that a line put right after the release is right on the site
too, and from the tag when `main` has no such section.

Since 3.1.0-beta.3 the Windows files have fixed names: `PyxForge-Beta-Windows-x64.exe`, and
`PyxForge-Windows-x64.exe` for a version without a pre-release suffix. Older names follow PyxForge's own packaging (`tools/winpkg`, `tools/linuxpkg`, `tools/msixpkg`);
a file whose name carries another version is classified `other` and never offered.

## API

All routes are `GET`, JSON, `Access-Control-Allow-Origin: *`, and include `apiVersion`, `source`,
`fetchedAt` and `stale`.

| Route | Answer |
|---|---|
| `/api/v1` | the route list |
| `/api/v1/releases?channel=&limit=` | summaries, newest first (with `verified`, and `issues` when not) |
| `/api/v1/releases/latest` | the recommended release, in full; 404 if none |
| `/api/v1/releases/{stable,beta,dev}` | newest verified of a channel; 404 if none |
| `/api/v1/releases/{tag}` | one release by tag (`v` optional) |
| `/api/v1/downloads?channel=&os=&arch=` | files for a system and the `recommended` one, or a `notice` |
| `/api/v1/platforms` | platforms and formats per channel, plus support status |
| `/api/v1/update?current=&channel=&built=` | `updateAvailable` and the release, for the desktop app |
| `/api/v1/health` | `ok` or `degraded`, the source, and the upstream error if any |

Errors: `{ "error": { "status", "code", "message" } }` with 400 (`invalid_parameter`), 404
(`release_not_found`, `not_found`), 405, 500. Successful answers: `Cache-Control: public, max-age=60,
s-maxage=300` (30 s when stale); errors: `no-store`.

`/update` mirrors PyxForge's own `internal/update` rules: stable users get stable releases, beta users
beta or stable, dev users anything; the highest version wins, except on dev where the newest build
does. A dev build without `built=` gets no offer, because its version sorts below an older rc.

## Install scripts

They do **not** use this site's API: they ask GitHub directly and verify each file against the
release's `SHA256SUMS` (and, on Windows, GitHub's digest as well), so a compromised or stale site
cannot hand them a different binary. Details in [SECURITY.md](SECURITY.md).

`install.ps1` knows the fixed names used since 3.1.0-beta.3 and the versioned ones from before.
`install.sh` finds no Linux package in today's releases: it says so, shows how to build from source and
ends with code 3. The website does not mention either script.
