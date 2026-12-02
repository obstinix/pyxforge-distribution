# Plan: the experimental digital workshop

One plan, kept current. Research lives in `docs/RESEARCH.md`; the shipped system in `docs/DESIGN.md`.

**Vision.** An interactive 3D workshop, expressive editorial type and a real miniature IDE. Fewer
elements, stronger composition, everything that looks interactive works. Every claim stays true to
the PyxForge repository.

## Facts the site must respect

- PyxForge 3.1 draws its own editor and terminal; the embedded Neovim was removed (decisions D16,
  D17). Neovim may appear only as history, never as a current feature.
- Themes (from `internal/ui/theme`): house themes Smoked Kraft, Ink & Paper, Verdigris Forge,
  Monochrome; contrast themes Pure Black, High Contrast Dark/Light; 17 community themes. Accents:
  theme default, Crimson, Amber, Graphite, Copper, Azure, Teal, Violet, Moss, custom.
- PyxisOS v7 (sibling OS project) was built, booted and debugged with PyxForge
  (`docs/cross-project/pyxisos-integration.md` in the PyxForge repo).

## Milestones, in order

1. **Type and hero.** Pick a five-role system (logo, hero, section display, body, mono) from
   rendered boards; recompose the hero around a centred anvil with nothing overlapping by accident;
   keep a pointer-responsive hover on the hero type.
2. **Anvil.** One consistent frame, deliberate light and shadow, smooth drag orbit with inertia,
   scroll moves that mean something; no floating decoration.
3. **Themes and hammer.** The site wears PyxForge's house themes and accents; a themes section
   previews them live; picking up the hammer and striking cracks and breaks the glass as a
   transition into the next theme, reversible, with optional sound and a playful warning; ordinary
   controls stay available.
4. **Miniature IDE.** Editable code (cursor, selection, keyboard editing), terminal running safe
   predefined commands against the in-page example, build and debug controls that respond. Keep the
   gravity tabs. Nothing touches the visitor's machine.
5. **Story.** Go and Fyne, native architecture, editor history, terminal workflow, build/debug,
   themes, PyxisOS: shown, not told.
6. **Polish.** Cursor interactions where they mean something, mobile, reduced motion, detector,
   Lighthouse, a fresh critique.

Each milestone: check, build, look at 1440 and 390, test the interactions, commit and push.

## Working notes

- Node ≥ 22.23.4 (see `docs/DEVELOPMENT.md`). If `npx` misbehaves, call
  `node node_modules/astro/bin/astro.mjs`, `node scripts/postbuild.mjs` and
  `node node_modules/vitest/vitest.mjs run` directly.
- Commits as `obstinix`; no AI attribution anywhere; never force-push.
- The production domain is undecided: never hard-code one.
