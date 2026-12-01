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
JavaScript (the download center's channel/platform switch is pure CSS `:has()`). JavaScript adds
platform detection, a live freshness check against `/api/v1`, copy buttons, the terminal player and
the Three.js hero, which loads only on capable desktops without reduced motion or Save-Data.

**Relative URLs; the domain is deferred.** Nothing hard-codes a hostname. `PUBLIC_SITE_URL` (build
time) enables canonical links, the sitemap and absolute Open Graph URLs. Install commands show the
page's own origin, or the scripts' raw GitHub URL without JavaScript.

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
published or changed since the last run is listed but never recommended, downloaded from the
download center's buttons, or offered as an update until validation runs again.

Asset names follow PyxForge's own packaging (`tools/winpkg`, `tools/linuxpkg`, `tools/msixpkg`);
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
cannot hand them a different binary. Details in [SECURITY.md](SECURITY.md) and on `/install`.
