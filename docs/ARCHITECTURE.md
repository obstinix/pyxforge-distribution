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

**Static-first pages.** Every page is prerendered with the snapshot's data and works without
JavaScript. The pages never call `/api/v1`. JavaScript adds the drawer, copy buttons, the character
canvases, the breakable page and the 3D block, which loads after the page is ready and only where
WebGL2 is available, without Save-Data. See [The website](#the-website).

**Relative URLs; the domain is deferred.** Nothing hard-codes a hostname. `PUBLIC_SITE_URL` (build
time) enables canonical links, the sitemap and absolute Open Graph URLs. Every internal address goes
through `to()` in `src/lib/url.ts`, so a sub-path needs only `base` in `astro.config.mjs`.

## The website

One idea runs through it. "Low-level" is taken literally: the four things PyxForge does (edit, build,
boot, debug) lie on top of each other as beds of rock, always in that order, each with its own colour
and its own characters (`src/lib/beds.ts`). Two designs share the content: **Surface**, a printed
survey map, and **Bedrock**, a thin section of rock under crossed polarisers.

| Part | Where | Notes |
|---|---|---|
| Fracture | `src/fx/fracture.ts` | One Voronoi mosaic with rough edges. The 3D columns, the cracks and the shards all come from it. No DOM, unit-tested |
| Breaking the page | `src/fx/shatter/` | `snapshot.ts` draws the visible page into a canvas through an SVG `foreignObject` with styles, fonts and images inlined as `data:`; `shards.ts` is a small WebGL2 renderer; `cracks.ts` draws the damage before the break. Falls back to a crossfade |
| Character canvases | `src/fx/ascii.ts`, `fields.ts` | Canvases marked `data-ascii`. Six rows in rotation are renewed per picture, so phones keep up |
| 3D block | `src/fx/scene/` | The only user of three.js, in its own chunk. A picture of it (`src/assets/stills`) stands in until it runs, and stays where it cannot |
| Hover, focus, press | `src/fx/grain.ts` | Elements marked `data-grain`; the label sits in `data-label` above the canvas |
| Docs | `src/content/docs/*.md`, `src/lib/docs.ts` | Markdown rendered at build time; `{{version}}`, `{{file}}` and `{{size}}` come from the release data |
| Identity | `src/assets/identity/` | Provisional website assets, not PyxForge's official logo |

Two things to know when changing styles: selectors use `html`, not `:root`, because inside the
snapshot `:root` is the SVG; and shorthands with `var()` must not be combined with a longhand of the
same family in one rule, because Chrome then drops the shorthand from `cssText`, which the snapshot
reads.

If the pictures in `src/assets/stills` need renewing, call `capture('surface')` and
`capture('bedrock')` on the `[data-block]` canvas; both return a PNG as a `data:` address.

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
