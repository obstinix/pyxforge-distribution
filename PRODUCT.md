# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Three audiences, all primary; the site speaks to the broad one first and shows systems work as the distinctive strength:

1. **Systems learners and hobbyists** building boot sectors, kernels, bootloaders and operating systems, experimenting with QEMU and GDB.
2. **Professional low-level engineers** working on embedded systems, firmware, C, Rust and systems programming.
3. **General multi-language developers** who want a native, offline-capable environment with integrated tooling (C, C++, Rust, Go, Python, JavaScript, TypeScript, Java and more).

They arrive to understand what PyxForge is, decide whether to download it, get the right file for their system, install or update it, and (for contributors) learn how it is built.

## Product Purpose

PyxForge Distribution is the official website, download center, release API and install scripts for PyxForge, a native development environment. Success: a visitor understands the product in one screen, gets a verified build for their system without confusion, and trusts what the site says because every claim is true.

## Positioning

**Built with Go. Engineered for developers. Your entire development workflow, in one native environment.**

- **Go-native engineering** is the core of the identity, a deliberate engineering decision rather than a stack badge: one Go program drawn with Fyne and OpenGL, no Electron, no embedded Chromium, no browser application shell, distributed as a native program. Why it matters: one small binary that is both the desktop app and a command-line tool, quick to start, owning its child processes, with no web runtime between the developer and their tools.
- **The complete workflow:** edit, build, run and debug in one environment, with its own editor and terminal, Git, and QEMU and GDB integration that make it unusually strong for systems programming.
- **Offline-first and privacy-conscious:** no account, no telemetry, nothing uses the network unless the user asks.

## Capabilities and Constraints

- Accuracy rule: never claim every component is written in Go. PyxForge 3.1 is Go + Fyne with cgo for the OpenGL graphics driver; its editor and terminal are its own. The published 3.0 builds bundled Neovim as their editor (removed in 3.1, decisions D16/D17). The Windows installer ships MinGit. Compilers, QEMU, GDB and language servers are separate programs PyxForge drives.
- Performance claims are limited to what the project states and can reproduce: "starts in about 1.4 s" is the project's own warm-start figure (CHANGELOG, 3.1). No comparisons with other editors.
- Releases: only Windows x64 pre-releases are published (3.0.0-rc.2 beta, 3.0.0-dev.9237c75 dev); no stable release; Linux packages exist in CI but not on a release; macOS is not supported.
- The production domain is undecided; nothing may hard-code one.
- The site is static-first (Astro), with one Cloudflare Worker serving the release API; release data comes only from GitHub Releases.

## Brand Commitments

- Keep PyxForge's **mark** (anvil, crimson piece, amber spark; `internal/ui/brand`). The website may draw its own wordmark.
- Author and owner: obstinix. No AI attribution anywhere.
- No fabricated data: screenshots are the app's own renders, the terminal demo is a recorded session, no invented releases, files, metrics, users or testimonials.

## Evidence on Hand

- Real screenshots: `src/assets/screenshots/` (workbench, welcome, terminal, graph, settings-machine, themes), rendered by the app's own code.
- A recorded CLI session of `pyxforge build`, `inspect` and `run` on `examples/boot-sector` (3.1.0-beta.1, Windows 11).
- The real bytes of the example's `boot.bin` (512 bytes, signature 55 AA).
- Release data, checksums and notes from GitHub Releases.
- Absent, must not be invented: user counts, testimonials, benchmarks against other editors, a stable release, Linux release files.

## Product Principles

1. Truth over persuasion: every claim on the site is checkable in the source or the release.
2. Go-native engineering is the story; the workflow is the proof; privacy is the promise.
3. Getting the right, verified file must never take more than one decision.
4. Versatile without becoming generic: lead broad, show systems depth.

## Accessibility & Inclusion

WCAG 2.1 AA: 4.5:1 text contrast, full keyboard operation, visible focus, reduced-motion support, pages readable without JavaScript.
