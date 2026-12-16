# Autonomous progress

The checkpoint for unattended work on this site. A new session reads this first, then `git log`, then
carries on from **Next actions**. Commits go straight to `main` as obstinix, with no co-author lines;
push after each verified change, and never force-push.

Last updated: 2026-12-16, after `d8c6097`.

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
| `d8c6097` (and the commit before) | Rolling buttons are named once (the CSS copy had doubled every name: "Download Download"); bare-text buttons (About, 404) no longer show the roll's seam; Install's troubleshooting table uses the full width on phones |
| `7a56e5d` | Phones: the Edit chapter draws the `start:` block alone (bits 16 to sti), large enough to read; wide screens keep all 47 lines |
| `e6d3074` | Phones: platter and memory grid sit clear of their captions |
| `f175e6b` | Phones: two-column tables (Architecture, Docs, Install) stack, label over description |
| `982878d` | File names break only after hyphens and dots; commands wrap between address and path; -Flags kept whole (copied text unchanged) |
| `6e28fce` | Phones: release-notes tables stack, one block per file |
| `96b2850` | Go caption no longer says "beside this" (the cube is below the text on phones) |
| `c8368b3` (and the commit before) | 3D command shape matches `pyxforge build`'s real output (`ok     boot (40ms)`) |

## Current milestone

The design pass is done: every page at 390 and the subpages at 1440, plus the Ink & Paper light
theme on home and a subpage (no problems found there).

## Next actions

1. In light themes the anvil's lit top face reads almost black: the darkening filter for light
   themes (`html[data-light] .forge-gl` in global.css) flattens it. Look at lightening that face in
   the shader for light themes instead of filtering the whole canvas; check GPU time stays well
   under 4 ms.
2. Inline code with a leading `--` (for example `--channel beta` on Install) can break after the
   dashes on phones. Consider keeping short inline code unbroken.
3. Download at 1440: a tall empty band between the release card and "Every file in ..."; consider
   tightening the section gap.
4. Then a fresh full audit pass (console, Lighthouse, overflow at 1920/1440/390) to confirm nothing
   regressed.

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
  load is slower while the model and fonts arrive.

## Decisions

- Crimson means "act here" or "hot" only; errors use PyxForge's own error colour (`--danger`).
- Motion: `--snap` (120 ms) for UI, `--settle` (420 ms) for arrivals; the 3D is scroll-scrubbed.
