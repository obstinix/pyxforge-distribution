# Design

## Direction: the forge ledger

PyxForge's site borrows its material from the app itself rather than from a SaaS template: the
**Smoked Kraft** dark surfaces, the **Ink & Paper** light theme, and the mark's **anvil, crimson
piece and amber spark**. The composition reads like an engineering ledger: numbered sections
(`§01 · The loop`), mono technical labels, hairline rules, figure captions that say where an image
came from, and paper bands for the records (release ledger, distribution diagram).

Rules of the house, carried over from PyxForge's own CONTRIBUTING.md: no fake data. Screenshots
are the app's own renders; the terminal demo is a recorded session; no release, file or checksum is
shown that GitHub does not have.

## Type

| Role | Family | Why |
|---|---|---|
| Display and text | Bricolage Grotesque (variable, `opsz` axis) | Expressive at 150 px, calm at 16 px from one file; distinct from the Inter/Geist look of most developer sites |
| Technical labels, code, numbers | Forge Mono: a subset of GitHub's Monaspace Neon (OFL), renamed as the licence requires for modified fonts | Texture-healing monospace, 65 KB after subsetting (from 510 KB) |

Evaluated and not used: Source Code Pro (fine, but plainer than Monaspace for labels), Nerd Fonts
(icon glyphs are for terminals, not a website), Geist and Inter (the app's own UI fonts; the site
wanted its own voice). Scale: fluid `clamp()` steps from `--t-mega` (hero) to `--t-label`
(0.72 rem mono uppercase, +0.08em tracking). Headlines run tight (−0.045em to −0.055em).

## Colour

| Token | Value | Use |
|---|---|---|
| `--ink-0…4` | `#100e0c` → `#322b24` | Smoked Kraft surfaces |
| `--chalk` / `--graphite` / `--outline` | `#ece9e2` / `#b5b0a8` / `#969088` | text levels |
| `--paper` / `--paper-ink` | `#efe9de` / `#1c1916` | inverted bands |
| `--crimson` | `#d2475a` | the piece: primary action, section indices, focus of attention |
| `--amber` | `#d9a05b` | the spark: focus rings, beta channel, highlights |
| `--sage` | `#8a9a7b` | verified, stable channel, success |

No gradients for decoration, no glow except the hero's own light.

## Motion

- **Hero**: words rise in with a 90 ms stagger; the Three.js forge (the mark's real outline,
  extruded, flat-shaded with schematic edges, sparks thrown off the piece) fades in once loaded.
- **Reveal**: sections slide 18 px and fade over 0.9 s on `--ease-out`, staggered 80 ms.
- **Page transitions**: cross-document View Transitions (CSS only).
- **Terminal**: commands typed at human pace, output in lines; starts when visible; Replay.
- `prefers-reduced-motion`: everything is instant, the hero stays the static SVG mark, the terminal
  shows the whole transcript.

## Navigation

A sticky glass bar with numbered items (`01 Features … 07 About`), the newest release as a channel
chip, and Download as the one filled button. Below 1100 px it becomes a full-screen numbered menu
(Escape closes it and returns focus).

## Interactive pieces, and why each earns its place

| Piece | Purpose |
|---|---|
| Three.js forge (home) | Brand recognition; lazy, desktop-only, paused off-screen |
| Recorded terminal (home) | Shows the actual CLI loop in 10 seconds |
| Annotated screenshot (home) | Names the parts of the real workbench |
| Download center | OS detection with manual override; channel switch; post-download checklist |
| Release timeline | Filter by channel (CSS only); files, checksums, notes |
| Module map (architecture) | Which package drives which outside program |
| API console (architecture) | Calls the live API from the page |

## References studied

Linear (type discipline and dark surfaces), Raycast (product-first presentation), Vercel (technical
clarity), Stripe (diagrams that explain), Apple (captioned detail). Awwwards' Developer and
Typography categories for editorial grids and oversized type; Evil Martians' study of 100 devtool
landing pages, whose findings (the hero states what it is and shows the product; install commands
up front; honesty about status) shaped the homepage order. None is copied: the palette, type, mark
and ledger structure are PyxForge's own.
