# Autonomous progress

The checkpoint for unattended work on this site. A new session reads this first, then `git log`, then
carries on from **Next actions**. Commits go straight to `main` as obstinix, with no co-author lines;
push after each verified change, and never force-push.

Last updated: 2026-12-16, after the layout-shift and theme fixes.

## How to work here

- Build: `npm run build` (astro build, CSP hashes, then a check that fails on localhost links).
  System Node 22.23.1 is too old for Astro 7.4.14; use Node 22.23.4 or newer.
- Checks before every commit: `npm test` (47 tests), `npm run typecheck`, `npm run build`,
  `npm audit --omit=dev --audit-level=moderate` (CI runs all four).
- Browser: `npx wrangler dev` serves `dist` with the Worker on port 8787. Check each change at
  1920, 1440 and 390 px for overflow (`scrollWidth` equals the viewport width) and console errors.
- Do not: hard-code a hostname (the domain is undecided; `PUBLIC_SITE_URL` stays unset), touch the
  PyxForge app repository (read-only source of truth), run the installer on this machine, claim
  features PyxForge does not have, or remove Terminal Gravity, the CLI demo, release compare or the
  architecture explorer.
- Decided and not to be redone: the type system (Sporting Grotesque, Instrument Sans, Departure Mono,
  JetBrains Mono for code, Le Murmure in the logo only); all-caps chapter titles; audit items
  #40 (six-beat home page) and #42 (varied chapter layouts) were skipped by the owner.

## Status

The design audit (`docs/website-audit.md`, findings in `docs/audit-findings.md`) is done except the
two skipped items: P0, P1, P2 and P3, plus the pixel-resolve title effect (`597a119`).

## Done in this run

| Commit | What |
| --- | --- |
| `597a119` | Titles resolve from pixels to vector in 360 ms (six steps) as they come into view |
| `e276ee4` | css-what pinned to 8.1.0: CI's npm audit was failing on new advisories (CI green again) |
| `483fce1` | Accessibility: split-flap boards carry a hidden text copy instead of aria-label on spans; diagram nodes named by their text; palette field id. Lighthouse 100/100/100 on home, architecture, download, features, releases |
| `4acd488` | 3D code shape: no lines cut mid-word; directives no longer crimson |
| (this commit) | No layout shift on load: split-flap tiles keep their letter's width while they cycle (home on a phone went from CLS 0.049 to 0). The 3D scene keeps the forge's own crimson, amber and sage in every theme (they were read once from the theme and stayed stale after a switch) |
| `2d6b35b` | Solid bodies under the Go cube (tiles in each tile's own shade, grooved, the network tiles amber) and the Boot platter (a polished annulus under the tracks, the boot sector warm), each dithered in and out with its own shape like the anvil |
| `a7418eb` | The anvil as solid forged iron: a body from the same model under the points (dithered in and out), a narrower tone spread (no more salt-and-pepper), a sheen and warm rim, and embers rising off the hot bar. Owner's direction: the craft of blueyard.com's 3D (fine points over a solid volume, a drifting halo), not its look |
| `dec5cad` | Light themes: the anvil's lit face was drawn black (bone white came from --chalk, dark ink there); bone is now a fixed #f0ebe1 |
| `a4c863c` | Download: the file list no longer sits 220 px below its release card (about 140 px at 1440) |
| `2bf52f6` | Hyphen-led tokens in inline code (`--channel beta`) stay whole on phones |
| `d8c6097` (and the commit before) | Rolling buttons are named once (the CSS copy had doubled every name: "Download Download"); bare-text buttons (About, 404) no longer show the roll's seam; Install's troubleshooting table uses the full width on phones |
| `7a56e5d` | Phones: the Edit chapter draws the `start:` block alone (bits 16 to sti), large enough to read; wide screens keep all 47 lines |
| `e6d3074` | Phones: platter and memory grid sit clear of their captions |
| `f175e6b` | Phones: two-column tables (Architecture, Docs, Install) stack, label over description |
| `982878d` | File names break only after hyphens and dots; commands wrap between address and path; -Flags kept whole (copied text unchanged) |
| `6e28fce` | Phones: release-notes tables stack, one block per file |
| `96b2850` | Go caption no longer says "beside this" (the cube is below the text on phones) |
| `c8368b3` (and the commit before) | 3D command shape matches `pyxforge build`'s real output (`ok     boot (40ms)`) |

## Current milestone

3D quality, after the owner asked for the anvil to look less noisy, taking blueyard.com's 3D as the
reference for craft (not for palette or shape). The anvil (hero and closing), the Go cube and the
Boot platter now have solid bodies under their points.

## Next actions

1. The strip (Build) and the memory grid (Debug) are still points only: they are tiles of bytes, and
   points read well there; only add bodies if the owner asks.
2. Embers only run while the scene is awake (3 s after the last scroll or pointer move, then they
   settle with everything else). If the owner wants them always alive on the hero, that means a
   continuous render loop on the hero: weigh it against battery.
3. Audit the other seven pages for layout shift the same way (a buffered `layout-shift`
   PerformanceObserver in an init script, at 390 and 1920).

## Outstanding issues

- The whole-window screenshot is 1x; a 2x capture needs PyxForge's `tools/snapshot` run in the app
  repository.

## Test results (this run)

- `npm test` 47/47, `astro check` 0 errors, `npm audit` 0 vulnerabilities, CI green on `main`.
- Lighthouse (accessibility, best practices, SEO): 100 on all eight pages.
- Console: no errors or failed requests on any page (the not-found page's own 404 aside).
- Overflow: none on any page at 1920, 1440 or 390.
- Scroll performance, home at 1920 (144 Hz display): about 7 ms a frame in every chapter, p90 at
  most 10 ms; no long animation frames. Measure after the page has settled: the first scroll after
  load is slower while the model and fonts arrive, and a second copy of the site open in another
  tab or the app's browser pane competes for the GPU (frames near 65 ms that vanish when it is idle).

## Decisions

- Crimson means "act here" or "hot" only; errors use PyxForge's own error colour (`--danger`).
- Motion: `--snap` (120 ms) for UI, `--settle` (420 ms) for arrivals; the 3D is scroll-scrubbed.
