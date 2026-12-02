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

- **Other pages, light:** every page title's first clause is a slanted Workbench plate (`.h1 .plate`, global), the dimmed clause stays in Anybody; working blocks (download panel, release compare, install/release cards, notes, the verifier's drop zone) share glass tokens `--glass-bg/--glass-blur/--glass-shadow`, redefined inside `.paper` bands so glass on paper stays paper. No 3D on those pages: on /download it would cost about 600 KB for no job. Detector 0 on all pages at 1440/390; no sideways scroll at 390.
- **Easter-egg polish:** loose panels stack on each other (floor = top of the panel beneath, re-fall when one is tidied away); hard landings flash the edge amber (`.clink`); the hammer cracks the glass on the first throw (cracks heal after 9 s) and shatters it on the second; keyboard path: B on the HUD view button throws the hammer at the middle of the screen. Note for testing: a background Chrome tab throttles rAF to ~1 Hz, which looks like stuck physics.
- **Owner feedback round (2 Dec 2026, evening).** "Separate scrollbar, empty right side" was my DevTools viewport emulation in the shared Chrome window, not the site; cleared. Display type is now **Workbench** (OFL, Jens Kutilek; axes SCAN/BLED), slanted 11°, for the hero plates and a redrawn wordmark (5.41:1); headings and text stay Anybody, so hero and subheadings no longer share a face. Glass floating header with pill nav hover; Download redesigned as a machined key (lift, light sweep, sink, arrow drop); glass ghost secondary. Hero recomposed: anvil centred and whole, "EDIT. BUILD." top-left and "BOOT. DEBUG." low-right framing it; letters' phosphor follows the pointer and powers on at load. Anvil rebuilt in Blender with a real turned cone horn and two-step chamfers; hammer with octagonal head, wedge peen, tapered handle. Easter eggs (`src/scripts/bench/eggs.ts`): grab-and-fling panels with gravity and tints; carry the hammer and let go to crack and shatter the screen into the **phosphor dimension** (amber CRT theme + wireframe bench), with "Back to the forge". Panel text raised to 13px. Detector 0/0; 47 tests.
- **Immersive redesign, finish round (commits 21003d7, 3ae82aa, c15576c).** Lighthouse mobile 100/100/100/100, CLS 0: the debugger's scrollIntoView jumped the page on load, so panels now scroll only themselves. The finish reviewer (fresh context) returned *fix*. It found that `font-stretch: clamp(%, % + vw, %)` is invalid, so every nameplate had rendered at 100%; widths are now stepped percentage media steps. Also fixed: the forge half-ring of panels; the HUD only shows over bench-led chapters; truth labels; framing; provenance embedded in all 7 rasters (`impeccable embed-prompt`). Verdict pass: 7/10 resolved, the rest fixed in 5cc8c9b; documenter rewrote docs/DESIGN.md + .impeccable/design.json. `npx` broke in this shell after a restart: call `node node_modules/astro/bin/astro.mjs`, `node node_modules/vitest/vitest.mjs run` and `node scripts/postbuild.mjs` directly. A Blender MCP is now connected (owner installed it); the headless script still builds the assets.
- **Immersive redesign, part 1 (owner brief 2 Dec 2026: scroll-driven 3D, every element interactive, Blender, new type).** Decisions asked and answered: home immersive, other pages light; plain Three.js (no React); type researched and committed by the builder. Direction contract in `.impeccable/surfaces/src-pages-index-astro.md` (gitignored folder, keep it).
  - Type: **Anybody** (OFL, variable wdth 50-150 / wght 100-900) as machined nameplates that narrow instead of shrinking (`--w-display`), **Martian Mono** (OFL) for code/panels; Sprat/Ronzino/Sligoil removed. Monaspace rejected: its OFL reserves the name, so it can't be subset, and unsubset it is 445 KB. Wordmark redrawn from Anybody 150/850 outlines (fontTools), 13:1.
  - Blender: `scripts/blender/workbench.py` builds `public/models/workbench.glb` (anvil from the mark's profile with conical horn, waist, chamfers, hardy/pritchel holes; cross-peen hammer; 3.5-inch floppy) headless: `blender -b --factory-startup --python scripts/blender/workbench.py -- public/models/workbench.glb [preview.png]`. No Blender MCP; the owner offered an `irm | iex` installer from an unverified domain, which was declined (not needed).
  - The bench (`src/scripts/bench/scene.ts`, entry `index.ts`): one fixed WebGL canvas plus a CSS3D layer; chapter stations {at, az, el, d} with a hold-then-blend scroll ease; framing shifted right of the copy by a look-at offset (works for CSS3D too); panels are placed in their chapter camera's frame in screen pixels and scaled to about 95% of CSS size. Tiers: full (≥1100px, fine pointer: panels lifted), lite (panels stay in the page), still (reduced motion or a weak device), none. Every object is pickable: bytes (tooltip with address/bytes/ASCII, pin; in debug, a breakpoint), anvil/hammer/piece (strike with sparks), floppy (reboot), 51 package shards (open that part in GoBinary). Drag to orbit, pinch or Ctrl+wheel to zoom, HUD with chapter rail and keyboard turning.
  - Working panels (`src/components/bench/`): Editor+Explorer (real files incl. NASM listing and hex view of boot.bin; tabs; boot.asm types itself in), BuildLog (recorded session; Build again re-forges), Machine (QEMU screen + COM1) and Debugger, both driven by `src/lib/emu86.ts`, a tiny 8086 emulator for exactly this boot sector's instructions (tests prove it runs the real bytes to "PyxForge boot sector OK" on screen and serial).
  - Removed ForgeHero/forge-scene/forge-steps. Regression test `tests/commands.test.ts` tightened to file-like paths. 47 tests.
- Critique run 2 (dual-agent, 2 Dec 2026; fixes in 2524122): / 29/40 (was 28), /download 27/40 (was 30; one P0). Fixed: **P0** the /download PowerShell line copied `-File .install.ps1` (single backslash in a template literal; regression test `tests/commands.test.ts` scans every .astro string); phone note now above the first download button; h1/lede and empty-state headings spaced; verify commands name the real installer instead of `<version>`; file table stacks on phones and its scroller is focusable; Explore hint no longer prints over the plate caption; plate buttons 44px on touch; binary tiles on phones carry a share bar on one scale; home TOML is now the real `examples/boot-sector/pyxforge.toml`; screenshot caption says its terminal is the app's staged demo. Not done: callouts covering code in the screenshot, three overlapping honesty blocks (merge `.go-honest`), hero density for first-timers, network toggle switching the tab, `-Channel` wrapping on phones.
- Critique follow-ups (commit ca2b319): home now ends on the channel ledger and install ("What is not there yet" moved above it); jargon defined in place by `Glossed.astro` + `src/lib/gloss.ts` (cgo, QMP, GDB/MI: a button per term, definition on hover, focus or tap, clamped to the viewport, closed ones `display:none` so they never widen the page; tests in `tests/gloss.test.ts`); the terminal demo types and runs `pyxforge build` once when it first comes into view (stops on any interaction, reduced motion skips the typing, the replay is not announced). Detector: 0 findings on / at 1440 and 390. 43 tests.
- 3D/scroll directive and first critique fixes: commit 2d12d7e.
- Owner directive (2 Dec): every 3D element interactive, scroll-driven motion and parallax. Done: hero scene orbit (full turn, ±86° elevation), zoom (wheel while exploring/Ctrl, pinch, buttons, keys), hover card per block (address, bytes, ASCII), click to pin, debug breakpoint moves (instructions only, code ends at 0x31), anvil strike, keyboard (`[ ]`, arrows, +/-, 0, Enter, Esc), Explore mode for touch; CSS scroll timelines across the site (see DESIGN.md Motion). Verified in DevTools Chrome (the app's browser pane renders no frames while hidden).
- Impeccable critique of / and /download (dual-agent): / 28/40, /download 30/40. Fixed: Go facts half-width below 1100px; SmartScreen note under every Windows download; /download now gives the read-first install command (as home does); binary strip shows 5 packages + "more", network parts marked with an amber square (selection keeps crimson); callout markers hidden with their labels on small screens; "on the right" copy; Windows-only size hidden elsewhere; channel kept in the URL (`#linux-dev`); detection note clears once the visitor chooses; phone visitors told it is a desktop program; hashbox no longer a nested card; terminal input labelled; status bar shows the real path; InstallTabs 1px scrollbar. Also found: the header blur never worked in Chrome (minifier kept only `-webkit-backdrop-filter`); the compare box caused CLS 0.23 (now rendered at build time, `src/lib/compare.ts`, tests added).

- Research pass 3 → applied: each release now records the **commit its tag points to** (`commit` in releases.json, resolved by `scripts/snapshot.mjs` via GitHub's commits API, checked against local `git rev-parse`; carried by `applyVerification` only while files are unchanged; test added). Shown on /releases, /download, and the compare box links GitHub's tag comparison. Removed the dead `validate:releases` npm script (its file never existed).

- Laptop (1280) pass of every page. Fixed: long install commands were cut off (now wrap with a hanging indent); **Copy included the `PS> ` / `$ ` prompt** in what it copied, which would break a pasted command (prompts now stripped; checked all four install commands). Note: screenshots in the pane can catch the 0.4s panel fade on /download mid-way; the end state is right.

- Architecture: the release-flow diagram is interactive: click or Enter on any box lights it, its neighbours and its wires, dims the rest, and explains that part (facts checked against release-windows.yml and internal/update). Esc clears.

- Releases: "Compare two releases" (`ReleaseCompare.astro`): pick any two, see days between, channels, verification, and each file added / gone / resized / same (matched by name with the version removed). Tablet (768) pass: no overflow on home/download/releases/architecture.

- QA round: Impeccable detector **0 findings on all 8 rendered pages**; Lighthouse mobile 100/100/100 (a11y, best practices, SEO) on home, download, docs; no horizontal overflow at 390px on any page; OG image redrawn (new wordmark); docs/DESIGN.md and docs/TOOLING.md rewritten (tooling table separates used vs installed-only skills honestly).

- Footer as PyxForge's own status bar: live API health light (real `/api/v1/health` request), channel+version → /download, data date → /releases, current page, and a button for the command palette; above it a dark embossed PYXFORGE nameplate cropped by the bar. Site-wide command palette (`Palette.astro`, native `<dialog>`; Ctrl+Shift+P as in the app, Ctrl/⌘+K): pages, docs sections, copy install commands for the current channel, checker, terminal. Docs TOC scroll-spy. Research pass 2 (footer.design gallery via Abduzeedo: Le Punch live timestamp + condensed brand; vereis.com Vim status-line footer; docs-site patterns: right-rail TOC with active section).

- Download center: in-browser SHA-256 checker (`Verifier.astro`; Web Crypto, file never uploaded, read progress, names the matching release file, detects renamed files; tested match and mismatch, hash cross-checked with Node); each Windows panel carries its one-line PowerShell install for its channel; post-download checklist links to the checker.

- "Inside the binary" (`GoBinary.astro`, homepage Go section): the shipped Go packages as one strip sized by real file counts (`go list`, windows/amd64, PyxForge commit f0d9256: 244 files, 51 packages), tabs per part with packages and the programs each drives, and a network toggle lighting the only two `net/http` importers (`managed`, `update`) plus git-through-the-git-program. PyxForge's own code has no `import "C"`; cgo comes in only through Fyne's driver.

- Typography round 2 (owner rejected generic sans): **Sprat Condensed** (Collletttivo, OFL; display, wedge serifs = stamped foundry type), **Ronzino** (Collletttivo, OFL; text/UI), **Sligoil** (Velvetyne, OFL; mono with ink traps; unmodified because its name is reserved). Ronzino/Sprat subset to Latin. Files + licences in `public/fonts`. Wordmark redrawn from Sprat Condensed Black (`Logo.astro`). Compared in browser against Sinistre, Halibut, Anybody, Big Shoulders, Syne, Handjet, Instrument Sans, General Sans, Space Grotesk, Manrope, IBM Plex Sans.
- Interactive terminal (`TermDemo.astro`, `scripts/term-demo.ts`, data in `lib/demo-session.ts`): typed commands, Tab completion, ↑/↓ history, suggestion chips that advance with state, copy transcript, reset, Ctrl+L; recorded outputs only, own messages prefixed `demo:`. Old replay `Terminal.astro` removed.
- Critique round 1 (Impeccable, 2 sub-agents) fixes: hero states it shows 3.1 vs the 3.0 download; anvil shaded and fully framed, plate 4:3; step panel not announced during autoplay + visible pause/play; phone download shows the file before the choices; tighter sections; Go list beside its heading; prose measure 38em; no 11px text; text-wrap pretty on li/dd.

- Round 2 (in progress): Impeccable 4.12.1 installed project-locally (`.claude/skills/impeccable`, agents in `.claude/agents`, hooks in gitignored `.claude/settings.local.json`); PRODUCT.md written via its init; design system rewritten (`src/styles/global.css`); (fonts later replaced, see above); own wordmark (`src/components/Logo.astro`, outlines from `scripts`-free fonttools run); new header/footer; forge hero driven by the real 512 bytes of `boot.bin` (`src/lib/bootbin.ts`, `ForgeHero.astro`, `scripts/forge-steps.ts`, `scripts/forge-scene.ts`); eyebrows/section numbers/one-sided bars removed site-wide; detector findings 189 → ~4.
- Round 1: Astro site (9 pages), Worker API `/api/v1`, validation gate, install.ps1/install.sh (tested: Windows CI clean runner full install/uninstall; WSL with real linuxpkg packages), CI + releases workflows, docs. Lighthouse 100/100/100 (round-1 design).

## Skills installed (project-local, verified discovered by Claude Code)

impeccable (4.12.1, primary review), frontend-design (Anthropic), web-design-guidelines (Vercel, pinned SHA verified), threejs-fundamentals/performance/animation/interaction, motion-design (LottieFiles), diagram-design, workers-best-practices, wrangler. Rejected with reasons in `docs/TOOLING.md`.

## Research references (inspected in browser)

- Tubik / Alphane Labs: orthographic hairline device drawing, single hue, Aeonik 500 headline + Aeonik Mono labels.
- Zynteiro exploded gearbox: hairline isometric on near-black, scroll-scrubbed without pinning, stagger = disassembly order.
- Zed: IBM Plex Serif light headline over a real editor screenshot. Ghostty: hero built from the product's own medium (ASCII in a terminal window).
- Reddit r/threejs, r/webdev threads: scroll-jacking criticised (iOS momentum), story-driven 3D praised only when navigation stays obvious.

## Known issues / pending

- OG image still uses the app's old wordmark (`scripts/og.mjs`).
- `docs/DESIGN.md` and `docs/TOOLING.md` describe round 1; update after typography settles.

## Next action

Round 3, art direction (owner request, 3 Dec 2026): direction contract in `.impeccable/surfaces/src-pages-index-astro.md` (v2, "the forge after hours"). Type chosen from six rendered boards: Bodoni Moda Italic (display), Archivo (heads, text), Departure Mono (labels, code), stencil wordmark from Big Shoulders Stencil (`scripts/brand/wordmark.py`); Workbench only in the phosphor dimension. Done in phase 1 (hero, 3D staging, home P1 and P2, header): layered headline (line one under the canvas, line two in front), anvil centred with studio reflections and contact shadow, the bytes as one hot billet, floor seated at the anvil's measured feet (the base used to sink through the grid), Go packages as an orbit of billets, panels inside the viewport, copy pinned beside its panel (130vh chapters), Limits as a ledger, the close hands over Download + size + SHA-256.

Phase 2 done (/download): the recommended file leads, channel and system behind one "Showing … Change" line, the header Download hidden there, the unsigned warning as three steps, Bypass explained, file table digests shortened with copy.

Phase 3 done (eggs): B throws the hammer from anywhere (not while typing), Esc mends a crack, the crack is jagged radial glass, the hero hint names B on keyboards, phosphor uses pixel mono below display size and re-applies once the model loads, the footer sits above the 3D layer.

Final pass done (3 Dec 2026): detector 0 findings on all 9 pages at 1440 and 390; Lighthouse 100/100/100; DESIGN.md and .impeccable/design.json rewritten for the new system; critique re-run: `/` 21/32 (was 19/32), `/download` 30/40. Fixed from it: bench panels solid steel (no blur), rail lists all 9 chapters, no glow in phosphor, edge colours restored after phosphor, Boot panel inside the frame, /download choices first in reading order, no drafting grid there, selection in bone not crimson.

## Next action

Open items from the round-3 critique, if the owner wants another pass:
1. `/` chapters 02-08 still share one Archivo-caps pattern; consider a Bodoni italic one-line anchor per chapter (no eyebrow labels: the craft floor bans them).
2. Lite tier (phones): the 3D can pass behind body copy in Build; consider hiding the canvas while a chapter's copy is in view.
3. `/download` release card: fold the full hash, PowerShell route and other files behind one "Verify or install another way" disclosure.
4. Wordmark kerning: the stencil outlines use advance widths only.

## Performance pass (2 December 2026)

- Trace on / at Slow 4G, 4x CPU, mobile: LCP 2425 ms -> 1117 ms, CLS 0.
- Cause 1: the hero letter loop read each glyph's rect after writing the previous glyph's axes (3.6 s of forced reflow). Now reads all rects first, and skips reads when no pointer is over the hero.
- Cause 2: workbench.glb was requested only after scene.js parsed. index.ts now fetches the model and imports scene + eggs together; scene.ts parses the buffer (`mount(stage, tier, model)`). Longest chain 6.8 s -> 5.1 s, all of it after first paint.
- The three chunk itself was not trimmed: named imports already tree-shake, and the bulk is WebGLRenderer, which the bench needs.

## Last checkpoint

See `git log -1`; updated with each milestone.

## Research pass 3 (2 December 2026)

- Go's download page (via a JuliaLang redesign thread): featured download, visible SHA-256, archive. Already here.
- Same thread: auto-detection is resented when it is wrong (Win64 seen as Win32, unknown Linux distros). Here, the detected system is named and changing it is one click: kept.
- dev.to, "The Download Page Is a Lie" (Oct 2026): checks the exact commit behind a tag before the version; the checksum list is the contract. → commit hashes added.
- Codrops, Exat microsite (Apr 2026): "one text block, one axis at a time" for variable-font demos; motion pauses off-screen. Noted for any type specimen; not applied.
