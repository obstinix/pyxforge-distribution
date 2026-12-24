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
call `/api/v1`. The graph loads after the page is ready, and only on a graphics card with WebGL2;
everywhere else a picture of it stands in. See [The website](#the-website).

**Relative URLs; the domain is deferred.** Nothing hard-codes a hostname. `PUBLIC_SITE_URL` (build
time) enables canonical links, the sitemap and absolute Open Graph URLs. Every internal address goes
through `to()` in `src/lib/url.ts`, so a sub-path needs only `base` in `astro.config.mjs`.

## The website

One idea runs through it: PyxForge's own source is the site. Things are nodes and links, they are drawn
with characters, and they have weight. What does not follow from that is not here.

| Part | Where | Notes |
|---|---|---|
| Character renderer | `src/gl/` | `atlas.ts` draws both faces into a texture array; `cells.ts` turns pictures and large type into characters. Plain WebGL2, no library |
| The graph | `src/graph/` | On the home page three packages are held out to the front, and the app's own window hangs before them: its terminal prints what the visitor boots. `explore.ts` names the eight parts while the whole is seen, and lights one package after the other until somebody takes over. `beside.ts` puts a small one on documentation pages and beside the release notes, looking at the packages a text is about; on small screens a flat map stands there. `build.ts` packs about 140,000 characters into 12 bytes each, holding each one as source text and as machine code; `scene.ts` draws and moves the camera; `sim.ts` is the weight; `view.ts` ties it to the page. Far packages draw a random part of their characters, enlarged; slow computers get fewer pixels, then fewer characters |
| Loose panels | `src/physics/` | `bodies.ts` is a solver for boxes (contacts, friction, stacking, sleep) without DOM; `loose.ts` takes a `[data-panel]` off the page by its title bar, keeps its place, and folds what is left lying. Away from the place they came from, folded panels are out of sight and the status bar still sends them home |
| Two designs | `src/styles/tokens.css`, `src/graph/looks.ts` | Source and Binary. Their faces, PF Source and PF Binary, have the same widths, so changing between them moves nothing |
| The logo | `src/components/Logo.astro`, `public/favicon.*`, `src/assets/identity/` | One block that is a P from the left and an F from the right. The bar has the drawing for small sizes, in the colours of each design; where the tabs leave no room for the name, the block stands alone |
| The glass | `src/theme/` | `fracture.ts` is one mosaic of rays and rings around the first blow, so a crack runs exactly where a shard will part. `snapshot.ts` draws the page into a canvas through an SVG `foreignObject` with styles, fonts and images inlined; `shards.ts` lets it fall and turns it into characters |
| Working panels | `src/panels/` | One machine (`machine.ts`, on the tiny emulator `emu86.ts`) that every panel shows. A visitor can type over the bytes of the boot sector: the disassembly, the registers and the screen follow, and without `55 AA` at the end it does not boot. The terminal answers with `src/data/cli.json`. `follow.ts` shows the same sector beside the tutorial, as it is at the step being read |
| The page as a file | `src/ui/bytes.ts`, `scripts/postbuild.mjs` | The build writes each heading's address in the finished file into it. Binary shows it, and it leads to those bytes |
| Controls | `src/ui/surface.ts`, `src/styles/controls.css` | CSS. The script only says where the pointer came in, and shows how the SHA-256 of the file begins and ends on the download |
| The PC's screen | `src/panels/vga.ts`, `src/panels/vgafont.ts` | 80 columns, or 40 in a small window, in the font of the video BIOS that QEMU ships, after the lines its BIOS prints |
| Search | `src/pages/search.json.ts`, `src/ui/palette.ts` | One JSON file made at build time |
| Documentation | `src/content/docs`, `src/lib/docs.ts`, `src/lib/blocks.ts` | Markdown with `{{...}}` for generated lists, recorded output, pictures and diagrams. Asking for something that does not exist fails the build |

Three things to know when changing styles. Selectors use `html`, not `:root`, because inside the picture
of the page `:root` is the SVG. Sticky elements carry `data-sticky`, so that the picture can freeze them.
And a shorthand with `var()` must not share a rule with a longhand of the same family, because Chrome
then drops it from `cssText`, which the picture is made from.

Reduced motion is a version of its own: the camera cuts, panels are simply down or home, the glass cracks
without flight, and nothing moves by itself.

### Generated data

| File | Made by | From |
|---|---|---|
| `graph.json`, `sheets.json` | `scripts/graph.mjs` | `go list`, the files themselves, and the machine code in a program built from them |
| `reference.json` | `scripts/reference.mjs` | A small Go program laid over a checkout with `-overlay`, so it can read PyxForge's internal packages |
| `cli.json` | `scripts/capture.mjs` | The released program, run on Windows |
| `releases.json` | `scripts/snapshot.mjs` | GitHub Releases |

The first three name the commit they were made from, and a test keeps them together. CI makes the graph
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
page shows.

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
