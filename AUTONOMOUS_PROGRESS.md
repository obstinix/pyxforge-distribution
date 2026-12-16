# Autonomous progress

The checkpoint for unattended work on this site. A new session reads this first, then `git log`, then
carries on from **Next actions**. Commits go straight to `main` as obstinix, with no co-author lines;
push after each verified change, and never force-push.

Last updated: 2026-12-16, after the 3D command-shape fix.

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
| (next) | 3D command shape matches `pyxforge build`'s real output |

## Current milestone

3D review, shape by shape. Done: code (edit), command (cli). Console and network on all pages:
clean (the only error is the 404 page's own 404). Chrome's "lazy images need dimensions" notice on
home and features is a false positive: every image has width and height.

## Next actions

1. Review the remaining 3D shapes (hero anvil, strip, platter, memory, cube, outline, cooled anvil)
   at 1920 and 390: legibility, framing, overlap with text, colours (crimson only for hot).
2. Lighthouse on install, docs and about (not yet run).
4. Design pass across the subpages (features, architecture, download, install, releases, docs, about).

## Outstanding issues

- The whole-window screenshot is 1x; a 2x capture needs PyxForge's `tools/snapshot` run in the app
  repository.

## Decisions

- Crimson means "act here" or "hot" only; errors use PyxForge's own error colour (`--danger`).
- Motion: `--snap` (120 ms) for UI, `--settle` (420 ms) for arrivals; the 3D is scroll-scrubbed.
