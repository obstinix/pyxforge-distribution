---
name: PyxForge Distribution
description: PyxForge's workbench in space, drawn from the product's own material.
colors:
  ink-0: "#0f0d0b"
  ink-1: "#14120f"
  ink-2: "#1c1916"
  ink-3: "#25201b"
  ink-4: "#302a23"
  chalk: "#ece9e2"
  graphite: "#b9b4ac"
  outline: "#9a948b"
  rule: "rgba(236, 233, 226, 0.1)"
  rule-2: "rgba(236, 233, 226, 0.2)"
  rule-3: "rgba(236, 233, 226, 0.34)"
  paper: "#efe9de"
  paper-2: "#e3dbcc"
  paper-ink: "#1c1916"
  paper-mute: "#565049"
  crimson: "#d2475a"
  crimson-text: "#e8798a"
  crimson-fill: "#c13a4d"
  crimson-fill-hi: "#ad3044"
  amber: "#d9a05b"
  sage: "#93a383"
  code-comment: "#8d877e"
  code-op: "#e8d9c4"
  code-reg: "#b8c7a7"
  code-num: "#d9a8a0"
  code-str: "#c9d6a3"
  code-ref: "#c8c2b8"
typography:
  display:
    fontFamily: "Workbench, Anybody, ui-monospace, monospace"
    fontSize: "clamp(3.25rem, 1.6rem + 6.6vw, 6rem)"
    fontWeight: 860
    lineHeight: 0.86
    letterSpacing: "-0.01em"
  nameplate:
    fontFamily: "Workbench, Anybody, ui-monospace, monospace"
    fontSize: "clamp(2.6rem, 0.9rem + 4.4vw, 5.4rem)"
    fontWeight: 860
    lineHeight: 0.84
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Anybody, 'Arial Black', ui-sans-serif, sans-serif"
    fontSize: "clamp(2.3rem, 1.5rem + 2.8vw, 3.6rem)"
    fontWeight: 800
    lineHeight: 0.98
    letterSpacing: "-0.012em"
  title:
    fontFamily: "Anybody, 'Arial Black', ui-sans-serif, sans-serif"
    fontSize: "clamp(1.75rem, 1.3rem + 1.7vw, 2.6rem)"
    fontWeight: 760
    lineHeight: 1.04
    letterSpacing: "-0.008em"
  subtitle:
    fontFamily: "Anybody, ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
    fontSize: "clamp(1.2rem, 1.1rem + 0.4vw, 1.4rem)"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  lede:
    fontFamily: "Anybody, ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
    fontSize: "clamp(1.1rem, 1rem + 0.35vw, 1.3rem)"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Anybody, ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
  small:
    fontFamily: "Anybody, ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Anybody, ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
  button:
    fontFamily: "Anybody, ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.01em"
  label-mono:
    fontFamily: "'Martian Mono', ui-monospace, 'Cascadia Mono', Menlo, Consolas, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1
  code:
    fontFamily: "'Martian Mono', ui-monospace, 'Cascadia Mono', Menlo, Consolas, monospace"
    fontSize: "0.8em"
    fontWeight: 400
    lineHeight: 1.7
rounded:
  inner: "2px"
  control: "3px"
  hud: "4px"
  panel: "6px"
spacing:
  cell: "24px"
  gutter: "clamp(16px, 3.2vw, 40px)"
  column-gap: "clamp(16px, 2vw, 32px)"
  section: "clamp(64px, 7.5vw, 112px)"
  chapter: "clamp(72px, 12vh, 140px)"
  header: "72px"
  max: "1320px"
components:
  button-primary:
    backgroundColor: "{colors.crimson-fill}"
    textColor: "#ffffff"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    height: "48px"
    padding: "0 18px"
  button-primary-hover:
    backgroundColor: "{colors.crimson-fill-hi}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.chalk}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    height: "48px"
    padding: "0 18px"
  button-secondary-hover:
    backgroundColor: "rgba(236, 233, 226, 0.05)"
  button-sm:
    height: "38px"
    padding: "0 14px"
  button-lg:
    height: "60px"
    padding: "0 22px"
  glass-panel:
    backgroundColor: "color-mix(in srgb, #14120f 72%, transparent)"
    textColor: "{colors.chalk}"
    rounded: "{rounded.panel}"
  glass-title-bar:
    textColor: "{colors.graphite}"
    height: "38px"
    padding: "0 6px 0 12px"
  glass-status-line:
    textColor: "{colors.outline}"
    height: "26px"
    padding: "0 12px"
  panel-button:
    backgroundColor: "color-mix(in srgb, #25201b 70%, transparent)"
    textColor: "{colors.chalk}"
    rounded: "{rounded.control}"
    height: "28px"
    padding: "0 10px"
  panel-button-hover:
    backgroundColor: "{colors.ink-4}"
  tag:
    textColor: "{colors.graphite}"
    typography: "{typography.label-mono}"
    rounded: "{rounded.control}"
    height: "28px"
    padding: "0 10px"
  command-well:
    backgroundColor: "{colors.ink-1}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.panel}"
    padding: "14px 16px"
  hud-rail-link:
    textColor: "{colors.outline}"
    rounded: "{rounded.inner}"
    height: "32px"
    padding: "0 8px"
  hud-rail-link-current:
    textColor: "{colors.chalk}"
  nav-link:
    textColor: "{colors.graphite}"
    typography: "{typography.button}"
  nav-link-current:
    textColor: "{colors.chalk}"
---

# Design System: PyxForge Distribution

## Overview

**Creative North Star: "The Workbench in Space"**

The site is PyxForge's own workbench, floated in a dark room. One forged object, the anvil from the product's mark, stands on a drafting-grid floor; the IDE's real parts (Explorer, Editor, Terminal, QEMU, Debug) are smoked-glass panels that do their actual jobs on the boot-sector example. The ground is Smoked Kraft, a warm near-black; text is chalk; steel is faceted and flat-shaded with chalk hairline edges. Crimson is the hot piece being worked and appears sparingly; amber is the spark and every signal. Everything shown is the product's own material, and anything emulated or replayed says so in place.

Type has three voices that never share a role: Workbench, a home-computer face drawn in scanlines, slanted 11 degrees, for the big plates and the wordmark (its SCAN and BLED axes swell under the pointer); Anybody for headings (wide, stepped by viewport) and reading; Martian Mono for code, measurements and the panels' chrome. Density is calm in the copy column and dense inside the panels, the way an IDE window sits beside a page of notes.

Motion has one clock: scroll position. The home page's 3D bench holds a camera station through most of each chapter and blends to the next near its end; the visitor can take the camera at any moment and scrolling hands it back. Everything else is state feedback. Reduced motion stills the bench and removes every scroll choreography; the page is complete without JavaScript or WebGL.

**Key Characteristics:**
- Warm near-black ground, chalk text, crimson and amber used as signals, never as fields.
- Anybody nameplates whose width steps down with the viewport; Martian Mono at 87.5% width for anything measured.
- Smoked glass panels: blur, a 1px chalk rule, a soft drop, no glow.
- Machined corners (3px controls, 6px panels), square channel swatches, faceted low-poly steel.
- The drafting grid (24px cells, a major line every 96px) as floor and page-head sheet.
- Scroll-driven, reversible, never scroll-jacked; every 3D object that looks touchable is.

## Colors

A warm, low-chroma dark scale with two hot accents and one cool-green verdict colour; paper bands invert it for records.

### Primary
- **Forge Crimson** (`crimson`): the piece being worked. The hot word in the hero nameplate, the 2px current-state underline (current nav page, active editor tab, current HUD chapter), the reading-progress hairline, the piece and the heated bytes in 3D, the breakpoint ring. Large display use only; never body text on the ground.
- **Crimson Text** (`crimson-text`): crimson for small text on the dark ground: prompts (`PS>`, `$`), the dev channel, directives in code.
- **Crimson Fill / Fill Hi** (`crimson-fill`, `crimson-fill-hi`): filled controls under white text (the primary button and its hover), and the text selection.

### Secondary
- **Spark Amber** (`amber`): focus rings, the caret, beta, network-capable packages, the boot signature block, selection outlines and hover tints in 3D, tooltip headings, labels in code, the pressed panel-button edge, degraded API status.

### Tertiary
- **Verified Sage** (`sage`): stable channel, a healthy API light, a completed copy, binary-file markers.

### Neutral
- **Smoked Kraft ink** (`ink-0` to `ink-4`): `ink-2` is the page ground; `ink-1` sits under commands, the footer and glass; `ink-0` is the deepest well (status bar, HUD glass, recessed commands inside panels); `ink-3` and `ink-4` are raised and hover surfaces.
- **Chalk** (`chalk`): primary text and the hairlines of the 3D world.
- **Graphite** (`graphite`): secondary text, ledes, panel chrome.
- **Outline** (`outline`): tertiary text, meta, captions, table heads; holds about 5.8:1 on the ground.
- **Rules** (`rule`, `rule-2`, `rule-3`): chalk at 10%, 20% and 34%, for dividers, panel and control edges, and hover edges respectively.
- **Paper** (`paper`, `paper-2`, `paper-ink`, `paper-mute`): record bands (release ledger, distribution diagram).
- **Code tokens** (`code-comment`, `code-op`, `code-reg`, `code-num`, `code-str`, `code-ref`): warm, desaturated source colouring shared by every panel that shows code; labels use amber, directives crimson-text, dim text outline.

### Named Rules
**The Hot Piece Rule.** Crimson marks the one thing being worked: the current state, the primary action, the hot word. It never fills a section, a card or a background.

**The Spark Rule.** Amber is for signals and focus. If it is not focus, a warning-grade state, the network or the spark itself, it is not amber.

**The Paper Inversion Rule.** A paper band re-maps the tokens inside it (chalk becomes paper-ink; crimson-text, amber and sage darken to hold contrast on paper) and switches to the light colour scheme. Records go on paper; the bench never does.

## Typography

**Display Font:** Workbench (with Anybody, ui-monospace), slanted 11 degrees
**Heading Font:** Anybody, wide (`--w-head`)
**Body Font:** Anybody (with ui-sans-serif, system-ui, Segoe UI)
**Label/Mono Font:** Martian Mono (with ui-monospace, Cascadia Mono, Menlo, Consolas)

**Character:** One variable family does both voices: at 150% width and weight 860 Anybody is a stamped, machined nameplate; at 100% and 400 it is a plain, readable text face. Martian Mono, narrowed to 87.5% and without ligatures, is the instrument readout beside it. Both are OFL, self-hosted, subset to Latin with every axis kept (Anybody wdth 50-150, wght 100-900, roman and italic; Martian Mono wdth 75-112.5, wght 100-800).

### Hierarchy
- **Display** (Workbench 400, 0.9, uppercase, `skewX(-11deg)`): the big plates. SCAN and BLED follow the pointer; on load they power on from 100 to 0 like a cold CRT.
- **Plates** (display): the hero headline as two plates framing the bench, "EDIT. BUILD." top left and "BOOT. DEBUG." low right (stacked on phones), and "TAKE IT / OFF THE ANVIL." at the close. One plate may run crimson.
- **Headline** (800, `headline` size, 0.98): every page's h1 and the home chapter heads. Width from `--w-head`.
- **Title** (760, `title` size, 1.04, 112% width): section heads.
- **Subtitle** (500, `subtitle` size, 1.2, normal width): item heads in lists and definition grids.
- **Lede** (400, `lede` size, 1.5, graphite, max 30em): the paragraph under a head.
- **Body** (400, 1.0625rem, 1.6): reading text; reading lines stay under about 75 characters (`.prose` children max 32em).
- **Label** (400, 0.8125rem, 1.45, outline): meta, captions, table heads. 13px is the floor for functional text.
- **Mono** (Martian Mono, 87.5% width, ligatures off): code (0.8em of context), versions, file sizes, addresses, the status bar, panel title bars, status lines and panel buttons.

Width steps, set per breakpoint on `:root` (font-stretch accepts only percentages, so these are stepped, never clamped):

| Viewport | `--w-display` | `--w-head` |
|---|---|---|
| above 1280px | 150% | 128% |
| to 1280px | 132% | 120% |
| to 960px | 112% | 108% |
| to 620px | 88% | 96% |
| to 400px | 78% | 90% |

The wordmark is PYXFORGE in Workbench, slanted 11 degrees, converted to outlines (5.41:1) so it never waits on a font; it sits beside the anvil mark, and the footer casts it at container width, cropped by the status bar.

### Named Rules
**The Nameplate Rule.** Display type narrows before it shrinks. Set width through `--w-display` / `--w-head` (font-stretch), never by clamp() on font-stretch and never by dropping the display face for a system one.

**The Mono Measures Rule.** Anything measured or machine-produced (version, size, address, hash, command, register) is Martian Mono at 87.5% width with ligatures off. Prose is never mono.

**The 13px Floor Rule.** No functional text below 0.8125rem, inside panels and the HUD included.

## Layout

A 1320px container with a fluid gutter, a 12-column grid for content pages, and section padding that breathes between 64px and 112px; consecutive sections are divided by a single `rule` hairline. Page heads and the home hero sit on the drafting sheet: a measured grid of 24px cells with a heavier line every 96px, registered to the content column's left edge and faded out before the reading text begins.

The home page is a story of chapters over a fixed, full-viewport bench. Each chapter is a two-column grid (copy 5fr, panel 7fr, gap clamp(28px, 4vw, 64px)); when panels are lifted into 3D, the copy column is sticky (header height plus 12vh) and the panel's slot in the page stays empty. Chapter heights depend on the bench tier: 175vh for bench-led chapters in full, 120vh in lite, natural height otherwise. The opening chapter is a full `100svh` with its copy aligned to the bottom-left; on phones the copy drops to start a third of the way down so the bench shows above it. A left-to-right ink scrim (78% to clear by 52%) keeps copy legible over the bench; under 960px it becomes an even 55% wash. On wide screens the camera frames its subject right of centre (19% of the view) so the copy owns the left.

Breakpoints in use: 400, 620, 760, 960, 1080 (main nav collapses to a full-height menu), 1100 (panels lift into 3D at and above), 1280. Under 960 every two-column chapter and the get-it grid stack to one column.

## Elevation & Depth

Depth comes from smoked glass and from real 3D, not from a shadow scale. Flat surfaces are tonal (ink steps and hairline rules). Glass is the one raised material: a 14px backdrop blur with slight saturation, a 1px `rule-2` edge, a 1px inner top highlight and one soft, long, dark drop. The HUD and the 3D tooltip are lighter glass on `ink-0` (10px and 8px blur); the header is a floating pane of the same glass (ink-1 at 58%, 18px blur, 1.35 saturation, rim highlight, 10px corners). In the bench, depth is fog from 16 to 40 units, a warm key and hemisphere light, a cool rim, flat-shaded facets and chalk edge lines at 22% opacity; the grid floor is chalk at 3.5% (minor) and 9% (major).

### Shadow Vocabulary
- **Glass lift** (`box-shadow: 0 1px 0 rgba(236, 233, 226, 0.06) inset, 0 24px 48px -18px rgba(0, 0, 0, 0.55)`): every glass panel.
- **Current marker** (`box-shadow: inset 0 -2px 0` crimson): the active editor tab and the current HUD chapter; it is an underline, drawn as a shadow so it does not shift layout.
- **Key travel** (a 2px bottom border on `kbd`): keyboard keys only.

### Named Rules
**The Smoked Glass Rule.** Glass is blur, a 1px chalk rule and a soft drop. No glow, no coloured shadow, no gradient border.

**The Recede Rule.** In 3D only the chapter's own panels are present; the others step out (opacity and visibility over 0.45s). In the opening shot the four ring panels show at 78% so the anvil leads.

## Shapes

Machined, not soft. Controls (buttons, tags, panel buttons, kbd, inline code) take a 3px radius; panels, plates, commands, notes and screenshots take 6px; HUD glass and the tooltip take 4px; hit targets inside them (rail links, HUD buttons, tab close) take 2px. Nothing is pill-shaped. Channel and file-type markers are hard squares (7px and 8px); the only circle is the API health light. Edges are 1px hairlines throughout; separators inside panels are hairlines, and the build log's completion line is a dashed hairline. In 3D, every form is faceted: the Blender anvil, hammer and floppy are low-poly and flat-shaded, the piece, spark and the 51 package shards are octahedra, and the 512 bytes are 64 boxes.

## Components

### Buttons
Machined controls that press.
- **Shape:** gently squared corners (3px), 1px edge.
- **Primary:** crimson fill under white text, 48px tall with 18px side inset. It may carry a measurement in its own segment (the installer size), set in mono behind a hairline divider.
- **Secondary:** transparent with a `rule-3` edge and chalk text; hover brings the edge to chalk and a 5% chalk wash.
- **Sizes:** 38px (header), 48px, 60px (hero and get-it).
- **Hover / Active:** colours ease over 0.18s; icons nudge in their direction (download down 2px, arrow right 3px); a press sinks 1px. Disabled is 45% opacity.
- **Quiet link (arrow link):** semibold, an underline that draws in from the left over 0.3s and an arrow that travels 3px.

### Glass panel (signature)
An IDE panel in smoked glass, the same component in the page and in 3D.
- **Title bar** (38px, mono, graphite): the panel's name in chalk semibold, then where it is (a path or target, outline, truncating), then its actions at the right. Separated from the body by a `rule` hairline.
- **Body:** the working surface (tree, tabs and code, log, screen and serial, disassembly and registers). It scrolls inside itself and never moves the page.
- **Status line** (26px, mono, outline): live state on the left (cursor position, language, machine state, step count), the truth label pushed to the right. On narrow screens the truth label shortens rather than disappears.
- **Panel button:** 28px, mono, a `rule-2` edge on 70% `ink-3`; hover lifts to `ink-4` with a `rule-3` edge; pressed (aria-pressed or `.on`) takes an amber edge; a press sinks 1px. Keyboard shortcuts sit inside as `kbd` and hide under 760px.
- **Code colours:** comments `code-comment`; labels amber; mnemonics `code-op` semibold; registers `code-reg`; numbers `code-num`; strings `code-str`; directives `crimson-text`; references and keys `code-ref`; dim text outline. The terminal reuses `code-op` for run lines and `code-reg` for success.
- **Selection inside panels:** a 16% crimson wash for the selected tree row; the active tab is chalk on a half-`ink-0` ground with the crimson underline.

**The Truth Label Rule.** Any panel whose content is emulated, replayed or staged says so in its status line or caption, in plain words: "Emulated in this page from the real 512 bytes" (QEMU), "Emulated in this page, real bytes" (Debug), "Replayed from a recorded session · Windows 11" (Terminal), "Its own editor (PyxForge 3.1)" (Editor), "Demo in your browser" with an explanation line (the command-line terminal). The hero states which version the page shows against the version the download is.

**The Page-First Rule.** Panels are written into the page flow and work there. The bench may lift them into 3D; it never owns content the page lacks.

### Channel badge and tag
- **Channel:** a hard 7px square in the channel's colour and its name in semibold label size (stable sage, beta amber, dev crimson-text).
- **Tag:** 28px, mono label, `rule-2` edge, 3px corners, graphite; the header's release tag lifts to chalk with a `rule-3` edge on hover.

### Command well and copy
- **Command:** mono on `ink-1` in a 6px plate with a `rule-2` edge; prompts in crimson-text and unselectable, comments in outline; long commands wrap with a 4ch hanging indent. Inside a panel or note, the command becomes a recessed `ink-0` well with no edge (never a card in a card).
- **Copy:** a full-height segment behind a hairline, icon and label; done turns sage with a check.

### Navigation
- **Header:** a floating glass bar, sticky 10px from the top, inset to the content width with 10px corners. Nav links are 36px pills that take an 8% chalk backing on hover; the current page carries a small crimson diamond. The primary Download is a machined key (inset top light, darker lower edge, lift on hover with a sweep of light, sink on press; the arrow drops); secondary buttons are panes of the same glass. Under 1080px a 40px menu button opens a full-height menu of large display-face links with arrows (the current one's arrow crimson). A crimson reading-progress hairline runs along the header's lower edge, driven by scroll.
- **Footer:** link columns with label-size outline heads, the cast nameplate, and a mono status bar in the manner of PyxForge's own: API light, channel and version, data date, current path, and the command palette (Ctrl+Shift+P), each field live or a link.
- **Bench HUD (home):** fixed bottom-right glass: a chapter rail (Forge, Edit, Build, Boot, Debug, Go, Get it; `aria-current="step"` underlines the current one in crimson) and view controls (turn, zoom in, zoom out, reset). It shows only while the bench leads (forge to debug) in full and still tiers, and only in the opening on lite; under 760px only the turn and reset buttons remain; coarse pointers get 44px targets. The "Drag to turn" hint hides once the visitor has taken the camera.

### The bench (signature, home page)
One Three.js scene, fixed behind the story, loaded after first paint and drawn only while the page is visible.
- **Tiers** (set on `html[data-bench-tier]`): **full**: fine pointer and at least 1100px wide; scene, choreography and panels lifted into CSS3D. **lite**: touch or narrower; scene and choreography, panels stay in the page. **still**: reduced motion, or under 4 GB memory or 4 cores; one still view per chapter (cut, not blended), no idle drift, turned only by the visitor. **none**: no WebGL or Save-Data; the page as written. Pixel ratio caps at 2 (full) or 1.5, and drops to 1 once if frames stay slow for two seconds.
- **Stations:** one camera station per chapter (forge, edit, build, boot, debug, go, cli, limits, get). A station holds for the first 58% of its chapter, then smoothstep-blends to the next. The bytes take a pose per chapter (a cloud of ore, lines of source, the ingot, into the disk, a raised ingot for debug) and travel in byte order. The hammer, piece and spark belong to the forge and step out of the shots that look back across it; the floppy appears for boot; the 51 Go packages orbit as shards from the go chapter on, network-capable ones amber.
- **The forge half-ring:** in the opening shot the Explorer, Editor, Terminal and QEMU panels wait small (about 40-42% scale) and recessed in a half-ring around the anvil, then fly to their own places as the story leaves the forge.
- **Lifted panels:** placed in each station's shot by screen-pixel offsets from the subject plus a depth toward the camera, facing the camera, and scaled to show at about 95% of their CSS size so their text stays crisp. Their width is fixed per panel (250 to 640px). Below 1100px they drop back into the page.

### Interaction inventory
- **Bench canvas:** drag turns (a mouse turns freely; touch turns sideways only so the page still scrolls); pinch and Ctrl+wheel zoom (0.45x to 1.9x); the plain wheel always scrolls the page. Hover names what is under the pointer in the tooltip (a byte block's address, bytes and text; a package's file count and group; the anvil, hammer, piece or disk). Click strikes the anvil (anvil, hammer or piece), boots the disk, pins a block (in debug, sets a breakpoint on the first instruction in it), or opens a package's part of the program. Scrolling eases the camera back to the story.
- **HUD view button (keyboard):** arrows turn, + and - zoom, 0 resets, Enter or Space strikes.
- **Editor:** every file in the Explorer opens; folders expand; tabs close and switch with arrow keys; clicking a line or a hex byte updates the status position. boot.asm types itself in once when the edit chapter arrives.
- **Terminal:** "Build again" (Ctrl+Shift+B) replays the build and forges the ingot again; it plays once on arrival.
- **QEMU:** Boot and Reset; boots once on arrival; clicking the disk on the bench boots again.
- **Debug:** Step (F10), Continue (F5), Restart; click an address or a bench block for a breakpoint.
- **Site-wide:** copy buttons, the command palette (Ctrl+Shift+P), the header menu, the footer status bar.
- **Easter eggs (home, wide screens, mouse):** grab a lifted panel by its title bar and it comes off the bench, falls under gravity and settles at the foot of the screen at 80% scale, still working; each grab tints it the next mark colour; double-click or "Tidy the bench" sends it home. Carry the hammer (drag, not click) and let go: the screen cracks from that point, shatters, and the page lands in the other dimension.
- **The other dimension (`html[data-dim=phosphor]`):** inside the machine. Amber phosphor tokens replace the palette, everything is monospaced, scanlines lie over the page, the plates and headings turn their scanlines up, and the bench redraws as amber wireframe. Remembered per visitor; "Back to the forge" (HUD) breaks the glass back.

### Motion
**The Scroll Is the Clock Rule.** Story motion follows scroll position only: no timers driving the story, no scroll-jacking, reversible by scrolling back. Page CSS motion uses scroll timelines (section heads and ledes rise 40px into place, movement only and never a fade; the drafting grid drifts slower than the page; paper bands lift 48px; the reading-progress hairline; the footer nameplate's letters rise into the plate) and nothing is hidden where timelines are unsupported.

Easing decelerates and never overshoots (`--ease`), with `--ease-io` for exits. State transitions run 0.15-0.3s; panels step out over 0.45s; the bench fades in over 1.2s; pages cross-fade (0.18s out, 0.32s in). Authored moments are few and earned: the hammer strike (0.32s up, 0.12s down, sparks for 0.9s, a brief shake), the typed editor, the replayed build, the emulated boot.

**The Still Tier Rule.** Under reduced motion there is no scroll choreography, no idle drift, no typing, no replay animation, no cursor blink and no page cross-fade; the bench becomes the still tier and moves only when the visitor moves it; chapters cut between stations instead of blending.

## Do's and Don'ts

### Do:
- **Do** use crimson for the one hot thing (current state, primary action, one hot word) and amber for focus and signals.
- **Do** set display type through `--w-display` / `--w-head` so it narrows by viewport step; keep font-stretch in percentages.
- **Do** set every measurement, version, address and command in Martian Mono at 87.5% width with ligatures off.
- **Do** build new IDE surfaces from the glass panel: title bar, working body, status line, panel buttons.
- **Do** put a plain truth label on anything emulated, replayed or staged, and say which version a page shows.
- **Do** write content into the page first; lift into 3D only on the full tier, and keep the page complete without JavaScript or WebGL.
- **Do** make every 3D object that looks touchable respond to hover, click and the keyboard path through the HUD.
- **Do** keep focus visible: a 2px amber outline offset 3px on every focusable element.
- **Do** keep text at 4.5:1 or better, functional text at 13px or larger, and coarse-pointer targets at 44px.
- **Do** invert onto paper bands for records (release ledger, distribution diagram).

### Don't:
- **Don't** add eyebrow or kicker labels above headings, or decorative section numbers (the install steps keep theirs: the order matters).
- **Don't** put a coloured stripe down one side of a card, list item or note; the 2px crimson underline is for current tabs, pages and chapters only.
- **Don't** nest cards: a command inside a panel is a recessed well.
- **Don't** add glow, coloured shadows or gradient text; glass is blur, a hairline and a soft drop.
- **Don't** round controls into pills or soften panels past 6px.
- **Don't** use Unicode glyphs as icons; icons are inline 24-unit, 1.75-stroke line SVGs.
- **Don't** hijack the scroll wheel or drive the story by timers; the wheel scrolls the page, Ctrl+wheel zooms.
- **Don't** fade text in on scroll; movement only, so contrast holds at every position.
- **Don't** show fabricated data: no invented releases, metrics, users or testimonials, and no unlabelled emulation.
