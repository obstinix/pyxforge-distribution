# Plan: the forge

One plan, kept current. Research lives in `docs/RESEARCH.md`; the shipped system in `docs/DESIGN.md`.

**Vision.** One field of points tells the story: it gathers into the anvil, then becomes what each
chapter is about (boot.asm, the 512-byte billet, the disk, memory at 0x7C00, the Go packages, the
command). Each chapter pins its title while the field re-forms, then hands over to a working panel
that Terminal Gravity lets a visitor pull off the page. Every claim stays true to the PyxForge
repository.

## Facts the site must respect

- PyxForge 3.1 draws its own editor and terminal; the embedded Neovim was removed (decisions D16,
  D17). Neovim may appear only as history, never as a current feature.
- Themes (from `internal/ui/theme`): house themes Smoked Kraft, Ink & Paper, Verdigris Forge,
  Monochrome; contrast themes Pure Black, High Contrast Dark/Light; 17 community themes. Accents:
  theme default, Crimson, Amber, Graphite, Copper, Azure, Teal, Violet, Moss, custom.
- PyxisOS v7 (sibling OS project) was built, booted and debugged with PyxForge
  (`docs/cross-project/pyxisos-integration.md` in the PyxForge repo).

## The system (shipped)

- **Type.** Logo: Le Murmure (outlined, `scripts/brand/wordmark.py`). Display: VG5000. Headings:
  Sporting Grotesque Bold. Body and UI: Instrument Sans. Labels, boards and code: Departure Mono.
- **3D.** `src/scripts/forge/particles.ts`: 26,000 points (11,000 on phones), scroll-scrubbed
  morphs with a per-point stagger and mid-flight scatter, pointer repulsion, drag rotation with
  inertia, click shockwave; `still` tier for reduced motion.
- **Effects, and why.** Scrollytelling with pinning (the story is a sequence of tools), split-flap
  boards (boot-era hardware; the hero, chapter boards, header counter), scroll text reveal (ledes),
  CRT (the QEMU screen), horizontal scroll (the Go chapter), FLIP (panels flying home), text roll
  and magnetic buttons (nav and calls to action), reveal footer. Not used: holographic cards, image
  trail, hover image reveal, cover flow (no imagery to carry them), stacking cards, liquid metal,
  dock magnification, curved wipes (decoration with nothing to say about PyxForge); image
  sequences are replaced by live morphs.
- **Terminal Gravity.** `src/scripts/gravity.ts`: grab any panel's title bar (touch: press and
  hold), throw it; it bounces, rings on hard landings, stacks, tints on each grab; double-click or
  "Tidy the bench" flies it home into the slot the page kept.

## Next

1. Inner pages: carry the boards and display face into Features, Download and Docs headers.
2. A hidden-tab and low-power check on real phones (frame budget, battery).
3. Refresh `docs/DESIGN.md` from the shipped build.
