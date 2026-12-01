# Continuation: PyxForge Distribution

Read this first in a new session, then `git status` and `git log -3 origin/main`, then do **Next action**.

## Status

- Phase: **visual identity overhaul (round 2)**, after the functional build (site, API, install scripts, CI) shipped and passed.
- Branch: `main` on `obstinix/pyxforge-distribution`. Not deployed (Cloudflare secrets not set by owner; deliberately "not yet").
- Author identity for every commit: `obstinix <obstinix@gmail.com>` (from `git config`). **No AI co-author trailers or credits anywhere.** Never force-push or rewrite history.
- Local build needs Node ≥ 22.23.4; system Node is 22.23.1. A verified portable Node 22.23.5 lives in the session scratchpad (`…/scratchpad/node/node-v22.23.5-win-x64`); recreate it if missing (nodejs.org zip + SHASUMS256 check).
- Preview: `wrangler dev` via `C:\pyxforge refactor v8\.claude\launch.json` (name `site`, port 8787). Restart it after each `npm run build` (it loses `dist/`).

## Owner decisions (binding)

- Three audiences, all primary: systems/OS learners, professional low-level engineers, general multi-language developers. Lead broad, show systems depth.
- Positioning: **Built with Go. Engineered for developers. Your entire development workflow, in one native environment.** Go-native engineering is the core identity; the complete loop and offline/privacy are the other two pillars. Never claim everything is Go (MinGit, external compilers/QEMU/GDB/LSPs, 3.0 builds bundled Neovim; 3.1 removed it). No invented performance numbers (1.4 s warm start is the project's own CHANGELOG figure).
- Keep: anvil mark, Smoked Kraft palette, crimson + amber, dark ground, square drafting grid, low-poly/technical direction. The site may draw its own wordmark.
- Typography must have personality (owner rejected generic sans picks incl. General Sans/Inter/Space Grotesk/Manrope). Explore Velvetyne, Collletttivo, Fontshare, Future Fonts, Google experimental, Monaspace; check licences.
- Every interactive-looking element must actually work. Terminal must accept typed commands (clearly labelled demo, never pretend to build).
- Production domain undecided: never hard-code one.

## Done (latest first)

- Round 2 (in progress): Impeccable 4.12.1 installed project-locally (`.claude/skills/impeccable`, agents in `.claude/agents`, hooks in gitignored `.claude/settings.local.json`); PRODUCT.md written via its init; design system rewritten (`src/styles/global.css`); Instrument Sans + JetBrains Mono (to be replaced, see Next); own wordmark (`src/components/Logo.astro`, outlines from `scripts`-free fonttools run); new header/footer; forge hero driven by the real 512 bytes of `boot.bin` (`src/lib/bootbin.ts`, `ForgeHero.astro`, `scripts/forge-steps.ts`, `scripts/forge-scene.ts`); eyebrows/section numbers/one-sided bars removed site-wide; detector findings 189 → ~4.
- Round 1: Astro site (9 pages), Worker API `/api/v1`, validation gate, install.ps1/install.sh (tested: Windows CI clean runner full install/uninstall; WSL with real linuxpkg packages), CI + releases workflows, docs. Lighthouse 100/100/100 (round-1 design).

## Skills installed (project-local, verified discovered by Claude Code)

impeccable (4.12.1, primary review), frontend-design (Anthropic), web-design-guidelines (Vercel, pinned SHA verified), threejs-fundamentals/performance/animation/interaction, motion-design (LottieFiles), diagram-design, workers-best-practices, wrangler. Rejected with reasons in `docs/TOOLING.md`.

## Research references (inspected in browser)

- Tubik / Alphane Labs: orthographic hairline device drawing, single hue, Aeonik 500 headline + Aeonik Mono labels.
- Zynteiro exploded gearbox: hairline isometric on near-black, scroll-scrubbed without pinning, stagger = disassembly order.
- Zed: IBM Plex Serif light headline over a real editor screenshot. Ghostty: hero built from the product's own medium (ASCII in a terminal window).
- Reddit r/threejs, r/webdev threads: scroll-jacking criticised (iOS momentum), story-driven 3D praised only when navigation stays obvious.

## Known issues / pending

- Impeccable critique (two isolated sub-agents) was interrupted by a usage limit and resumed; synthesize its findings when they arrive.
- OG image still uses the app's old wordmark (`scripts/og.mjs`).
- `docs/DESIGN.md` and `docs/TOOLING.md` describe round 1; update after typography settles.

## Next action

1. Typography round 2: specimen-compare expressive OFL families (e.g. Velvetyne, Collletttivo, Google experimental) in the browser; pick display + text + mono; regenerate wordmark.
2. Interactive terminal component (typed commands, history, suggestions, reset, copy), replacing the replay-only `Terminal.astro`.

## Last checkpoint

See `git log -1`; updated with each milestone.
