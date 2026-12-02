---
name: PyxForge Distribution
description: The forge floor drawn as a technical sheet.
---

# Design

## Direction

The forge floor drawn as a technical sheet: a smoked-kraft dark ground with a measured drafting
grid (24px cells, a heavier line every 96px) registered to the layout, the anvil mark's crimson
(the piece being worked) used sparingly, amber (the spark) for focus and signals, and paper bands
for records. Everything the site shows is the product's own material: the hero is built from the
real 512 bytes of the boot-sector example, the terminal replays a recorded session, the binary
map counts PyxForge's real Go files, the screenshots are the app's own renders.

## Type

| Role | Face | Why |
|---|---|---|
| Display (h1, section heads, wordmark) | **Sprat Condensed** Black/Bold (Collletttivo, OFL) | Wedge serifs read like stamped foundry type: the forge, in letters, with personality but under control |
| Text and interface | **Ronzino** Regular/Medium (Collletttivo, OFL) | A grotesk with quirks that stays readable at 15–17px |
| Code, data, annotations, terminal | **Sligoil** variable (Velvetyne, OFL) | A monospace with deep ink traps; technical without being a costume |

Ronzino and Sprat are subset to Latin (no Reserved Font Name); Sligoil ships unmodified because
its name is reserved. Licences sit beside the files in `public/fonts`. Rejected after browser
specimens: Instrument Sans, General Sans, Space Grotesk, Manrope, IBM Plex Sans (generic at
display size), Sinistre and Halibut (too bookish), Anybody and Big Shoulders (familiar), Syne (too
wide). Functional text never goes below 13px; reading lines stay under about 75 characters.

## Colour

| Token | Value | Use |
|---|---|---|
| `--ink-0…4` | `#0f0d0b` → `#302a23` | Smoked Kraft ground and surfaces |
| `--chalk` / `--graphite` / `--outline` | `#ece9e2` / `#b9b4ac` / `#9a948b` | text levels (outline is 5.8:1 on the ground) |
| `--paper` / `--paper-ink` | `#efe9de` / `#1c1916` | record bands |
| `--crimson` / `-text` / `-fill` | `#d2475a` / `#e8798a` / `#c13a4d` | the piece: large display, small text, filled controls |
| `--amber` | `#d9a05b` | the spark: focus rings, beta, network, signals |
| `--sage` | `#93a383` | verified, stable |

## Components

- **Buttons**: machined, 3px radius, 1px edge, press sinks 1px; the primary can carry a measurement
  segment (file size). Icons nudge in their direction on hover.
- **Channel badge**: a coloured square and the channel's name. **Version tag**: mono measurement.
- **Selectors** (download, release filters): whole-edge crimson + tint when chosen; no side bars.
- **Copy**: icon + label, turns into a check and "Copied".
- **Forge plate** (hero): four-step tablist with a progress rule, pause/play, 3D scene with a 2D
  byte-map fallback. The scene is a 3D view you can work: drag to turn it all the way round and
  over the top (touch turns sideways only, so the page still scrolls, until *Explore* is on),
  wheel/pinch/+/- to zoom (the wheel only while exploring or with Ctrl), hover a block for its
  address, bytes and text, click to pin it (in Debug, to move the breakpoint, only onto
  instructions), click or Enter to strike the anvil, `[ ]` to step through blocks, `0` to reset.
  Taking the camera stops the loop.
- **Terminal**: typed commands, Tab completion, history, suggestion chips, copy, reset. The first
  time it comes into view it types and runs `pyxforge build` once, unless the visitor got there first.
- **Gloss**: a dotted amber underline on a term (cgo, QMP, GDB/MI); hover, focus or tap shows a
  one-line definition on the raised ink surface. Definitions live in `src/lib/gloss.ts`.
- **Inside the binary**: one strip sized by real file counts, tabs per part, network view.
- **SHA-256 checker**: drop a file, hashed in the browser, named against every release file.
- **Command palette**: Ctrl+Shift+P (as in the app) or Ctrl+K, a native dialog.
- **Status bar footer**: live API light, release, data date, page, palette; above it a dark
  embossed nameplate.

## Motion

Authored moments: the forge loop (orthographic Three.js, blocks travel in byte order, a single
spark burst at the strike), the hero words setting in once, and the terminal. Scroll-linked
motion, all CSS scroll timelines (no script, no scroll-jacking, reversible): section heads rise
into place (movement only, never a fade, so contrast holds), the drafting grid drifts slower than
the page, paper bands lift in, the binary strip is drawn left to right, the release timeline's
spine draws as you read down it, a crimson reading-progress hairline runs under the header, the
footer nameplate's letters rise into the plate, and the hero scene turns a little as it scrolls
away. Everything else is state feedback. Reduced motion: no loop, no scroll motion; the 3D view
still responds to direct input, without easing. Note for the build: write scroll animations with
longhands (`animation-name` …), because the minifier drops an `animation` shorthand that is
followed by `animation-timeline`.

## Rules kept from Impeccable's craft floor

No eyebrow labels above headings, no decorative section numbers (the install steps keep theirs:
the order matters), no one-sided accent bars, no nested cards (commands inside panels are recessed
wells), no gradient text, no Unicode glyphs as icons.

## References actually inspected

Tubik's Alphane Labs (orthographic hairline device drawing), Zynteiro's scroll-scrubbed exploded
gearbox (stagger as storytelling, no scroll-jacking), Zed (real editor as the hero), Ghostty (hero
made from the product's own medium), footer.design via Abduzeedo (Le Punch's live mono timestamp,
large condensed brand), a Vim-status-line footer (vereis.com), r/threejs and r/webdev threads
criticising scroll-jacking and buried navigation in 3D sites.
