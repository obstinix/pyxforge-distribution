---
name: PyxForge Distribution
description: The forge after hours. One anvil lit like a product shot, the 512 bytes the only hot thing in the frame.
colors:
  ink-0: "#060505"
  ink-1: "#0a0908"
  ink-2: "#0d0c0b"
  ink-3: "#1a1816"
  ink-4: "#27241f"
  chalk: "#f0ebe1"
  graphite: "#bcb6ac"
  outline: "#979187"
  rule: "rgba(240, 235, 225, 0.1)"
  rule-2: "rgba(240, 235, 225, 0.2)"
  rule-3: "rgba(240, 235, 225, 0.36)"
  crimson: "#e2333f"
  crimson-text: "#f4707a"
  crimson-fill: "#c4202d"
  crimson-fill-hi: "#a61824"
  amber: "#e8a343"
  sage: "#9fb08c"
  paper: "#efe9de"
  paper-2: "#e3dbcc"
  paper-ink: "#151311"
  paper-mute: "#565049"
  paper-crimson-text: "#a3283b"
  paper-amber: "#8a5a17"
  paper-sage: "#4e6040"
  code-comment: "#8d877e"
  code-op: "#e8d9c4"
  code-reg: "#b8c7a7"
  code-num: "#d9a8a0"
  code-str: "#c9d6a3"
  code-ref: "#c8c2b8"
  phosphor-ground: "#120c05"
  phosphor-ink: "#ffd9a1"
  phosphor-mid: "#e0a85e"
  phosphor-heat: "#ff8a3d"
typography:
  display:
    fontFamily: "'Bodoni Moda', Didot, 'Bodoni 72', Georgia, serif"
    fontSize: "clamp(3.4rem, 0.4rem + 14.6vw, 14rem)"
    fontWeight: 500
    lineHeight: 0.86
    letterSpacing: "-0.035em"
    fontVariation: "'opsz' 96"
  nameplate:
    fontFamily: "'Bodoni Moda', Didot, 'Bodoni 72', Georgia, serif"
    fontSize: "clamp(3rem, 1rem + 6vw, 7.5rem)"
    fontWeight: 500
    lineHeight: 0.86
    letterSpacing: "-0.035em"
    fontVariation: "'opsz' 96"
  headline:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2rem, 1.3rem + 2.6vw, 3.4rem)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.01em"
    fontVariation: "'wdth' 125"
  chapter-title:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.9rem, 1.1rem + 2.3vw, 3rem)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.01em"
    fontVariation: "'wdth' 125"
  title:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.6rem, 1.2rem + 1.5vw, 2.4rem)"
    fontWeight: 760
    lineHeight: 1.04
    letterSpacing: "-0.008em"
    fontVariation: "'wdth' 112"
  subtitle:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.15rem, 1.05rem + 0.4vw, 1.35rem)"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  lede:
    fontFamily: "Archivo, ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
    fontSize: "clamp(1.1rem, 1rem + 0.35vw, 1.28rem)"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Archivo, ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
  small:
    fontFamily: "Archivo, ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
  meta:
    fontFamily: "Archivo, ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
  button:
    fontFamily: "Archivo, ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.01em"
  label:
    fontFamily: "'Departure Mono', ui-monospace, 'Cascadia Mono', Menlo, Consolas, monospace"
    fontSize: "0.6875rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0.08em"
  mono:
    fontFamily: "'Departure Mono', ui-monospace, 'Cascadia Mono', Menlo, Consolas, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
  code:
    fontFamily: "'Departure Mono', ui-monospace, 'Cascadia Mono', Menlo, Consolas, monospace"
    fontSize: "0.86em"
    fontWeight: 400
    lineHeight: 1.7
  phosphor-display:
    fontFamily: "Workbench, 'Departure Mono', monospace"
    fontWeight: 400
    letterSpacing: "0.02em"
    fontVariation: "'SCAN' 55, 'BLED' 35"
rounded:
  control: "2px"
  inline: "3px"
  panel: "4px"
spacing:
  cell: "24px"
  gutter: "clamp(16px, 3.2vw, 40px)"
  column-gap: "clamp(16px, 2vw, 32px)"
  chapter-gap: "clamp(28px, 4vw, 64px)"
  section: "clamp(64px, 7.5vw, 112px)"
  chapter: "clamp(72px, 12vh, 140px)"
  header: "64px"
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
  button-ghost:
    backgroundColor: "color-mix(in srgb, #0d0c0b 40%, transparent)"
    textColor: "{colors.chalk}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    height: "48px"
    padding: "0 18px"
  button-ghost-hover:
    backgroundColor: "color-mix(in srgb, #f0ebe1 6%, transparent)"
  button-sm:
    height: "38px"
    padding: "0 14px"
  button-lg:
    height: "60px"
    padding: "0 22px"
  panel:
    backgroundColor: "color-mix(in srgb, #0a0908 94%, transparent)"
    textColor: "{colors.chalk}"
    rounded: "{rounded.panel}"
    padding: "clamp(22px, 3vw, 40px)"
  panel-button:
    backgroundColor: "color-mix(in srgb, #1a1816 70%, transparent)"
    textColor: "{colors.chalk}"
    typography: "{typography.mono}"
    rounded: "{rounded.control}"
    height: "28px"
    padding: "0 10px"
  tag:
    backgroundColor: "transparent"
    textColor: "{colors.graphite}"
    typography: "{typography.mono}"
    rounded: "{rounded.control}"
    height: "28px"
    padding: "0 10px"
  command-well:
    backgroundColor: "{colors.ink-1}"
    textColor: "{colors.chalk}"
    typography: "{typography.code}"
    rounded: "{rounded.panel}"
    padding: "14px 16px"
  hud-rail:
    backgroundColor: "{colors.ink-1}"
    textColor: "{colors.outline}"
    typography: "{typography.label}"
    rounded: "{rounded.panel}"
    height: "32px"
    padding: "4px"
---

# Design System: PyxForge Distribution

## Overview

**Creative North Star: "The Forge After Hours"**

A near-black workshop with one thing lit. PyxForge's anvil stands dead centre of the opening, lit like a product shot by a warm key and a cool rim, and the example boot sector's 512 bytes rest on its face as one crimson billet: the only hot thing in the frame. The type does the staging. An enormous Bodoni Moda italic headline is set in depth around the anvil, its first line drawn behind the steel and its second in front, so the anvil occludes the words. The frame around it reads as a machine's data plate: Departure Mono labels in the corners, a chapter counter in the header, a ruled bar with a crimson progress hairline. Each chapter of the home page is a camera station on the same bench.

The system is strict about colour and generous with type. Bone text on a warm black ground, steel greys for everything secondary, one heat crimson, one amber spark, and a pale paper band where the site keeps records. Four type voices each own one job and never share it. Surfaces are solid smoked steel with a hairline edge; the depth in the page comes from the 3D bench behind the story, not from frosted layers.

Underneath is a second world for visitors who push on it: strike the screen with the hammer and the glass cracks, a second blow shatters it, and the site falls into the phosphor dimension, the inside of the machine, an amber CRT where Workbench and Departure Mono are the only faces.

**Key Characteristics:**
- One centred object, one hot colour, one live-signal colour.
- Four type voices, none shared: stencil wordmark, Didone italic display, Archivo heads and text, Departure Mono data.
- A layered headline: line one behind the WebGL anvil, line two in front.
- Solid smoked-steel panels with hairline edges; machined 2px and 4px corners.
- Rules and ledgers instead of cards; numbers and measurements always in mono.
- Motion tied to scroll, never a fade of text, and none of it under reduced motion.

## Colors

A warm near-black ground, bone and steel text, and exactly two signal hues: crimson for heat, amber for life.

### Primary
- **Heat Crimson** (crimson): the hot metal. The billet's colour in the 3D scene and the ingot's point light (#ff3b2f in the scene), the reading-progress hairline under the header, and the hairline marks of "here" and "chosen": the current page's 5px rotated square in the nav, the HUD rail's current chapter underline, the first audience rule, a selected download option's edge.
- **Forge Fill** (crimson-fill, hover crimson-fill-hi): the primary action only, under white text, and the text selection colour. Hover darkens to the deeper fill rather than brightening.
- **Hot Text** (crimson-text): small crimson type on the dark ground where the full crimson fails contrast: the shell prompt, the dev channel, assembler directives, a panel tinted crimson.

### Secondary
- **Spark Amber** (amber): live signals only. The focus ring and the text caret, the sparks thrown when the anvil is struck, the Go packages that touch the network, the beta channel, a degraded API LED, the tooltip's heading, assembly labels, the clink of a loose panel landing, the `0x7C00` numeral, the HUD's "Tidy" and "Back to the forge" words.

### Tertiary
- **Proof Sage** (sage): success and the stable channel only: a copied checksum, a healthy API LED.

### Neutral
- **Forge Ground** (ink-2): the page, the html background, the theme colour, the scene's fog.
- **Deepest Ink / Smoked Steel / Raised Steel / Edge Steel** (ink-0, ink-1, ink-3, ink-4): the status bar and recessed command wells; panels, the footer, HUD trays and command blocks; hover faces and inline code; scrollbars and pressed faces.
- **Bone** (chalk): primary text and the wordmark.
- **Steel Grey** (graphite): ledes, muted body, nav links at rest.
- **Iron** (outline): labels, meta text, list markers, captions.
- **Hairlines** (rule, rule-2, rule-3): section dividers and ledger rows; panel and control edges; link underlines and the ghost button's edge.
- **Record Paper** (paper, paper-2, paper-ink, paper-mute): the inverted bands that hold records (the about page's ledger, the architecture distribution diagram). Inside a paper band the signal hues shift to their paper variants (paper-crimson-text, paper-amber, paper-sage) so they hold contrast on light.
- **Code inks** (code-comment, code-op, code-reg, code-num, code-str, code-ref): syntax colours shared by every panel that shows source; desaturated so the two signal hues still lead.

### The phosphor dimension
Inside the machine (`html[data-dim=phosphor]`) the whole token set is redefined in amber: the ground becomes phosphor-ground, text phosphor-ink and phosphor-mid, crimson becomes phosphor-heat, and rules turn amber. Text carries a 6px amber glow and a fixed scanline layer multiplies over everything. This is the only place glow is part of the system.

### Named Rules
**The One Heat Rule.** Crimson is the only hot colour. It fills one thing (the primary action) and marks the rest with hairlines; it is never a decorative fill, a background wash or a second accent.

**The Spark Rule.** Amber means live: focus, a signal, a spark, a status. If nothing is happening, nothing is amber.

**The Paper Band Rule.** Records sit on paper. When a band inverts to paper, every token inverts with it; do not carry dark-ground colours onto paper.

## Typography

**Wordmark:** Big Shoulders Stencil, outlined to one SVG path (never a live font)
**Display Font:** Bodoni Moda Italic (with Didot, Bodoni 72, Georgia)
**Heading and Body Font:** Archivo, variable width (with system sans)
**Label/Mono Font:** Departure Mono (with Cascadia Mono, Menlo, Consolas)
**Phosphor only:** Workbench

**Character:** A die-stamped stencil name, a high-contrast Didone italic that does the theatre, a sturdy grotesque that runs expanded and upper case for headings and at normal width for reading, and a pixel mono that reads like BIOS text mode. All four are SIL OFL, self-hosted as Latin-subset woff2 with their licences beside them in `/fonts`; only Archivo is preloaded.

### Hierarchy
- **Wordmark** (Big Shoulders Stencil 800, opsz 72, +0.035em tracking, drawn by `scripts/brand/wordmark.py`): PYXFORGE beside the app's anvil mark. 17px tall in the header, 18px in the footer, and a 120px mono nameplate at container width in the footer, cropped by the status bar.
- **Display** (Bodoni Moda Italic 500, opsz 96, clamp(3.4rem, 0.4rem + 14.6vw, 14rem), line-height 0.86, -0.035em): the home headline only, lowercase in voice and set on one line per row. Smaller cuts of the same voice: the "Take it off the anvil." nameplate (clamp(3rem, 1rem + 6vw, 7.5rem)), the first clause of every page title (1.5em of the heading, sentence case, 1.3em on phones), and the phone menu's page names (2.4rem).
- **Headline** (Archivo 800, wdth 125, uppercase, clamp(2rem, 1.3rem + 2.6vw, 3.4rem), line-height 1): page titles after their display clause. Home chapter titles step down to clamp(1.9rem, 1.1rem + 2.3vw, 3rem) so the pinned copy and its panel share the frame. Width narrows to 112% under 960px and 100% under 620px.
- **Title** (Archivo 760, wdth 112, clamp(1.6rem, 1.2rem + 1.5vw, 2.4rem), line-height 1.04): section heads, sentence case.
- **Subtitle** (Archivo 600, clamp(1.15rem, 1.05rem + 0.4vw, 1.35rem), line-height 1.2): item heads in ruled rows.
- **Lede** (Archivo 400, clamp(1.1rem, 1rem + 0.35vw, 1.28rem), line-height 1.5, graphite, max 30em).
- **Body** (Archivo 400, 1.0625rem, line-height 1.6): reading lines held to 32em (about 75 characters). Small (0.9375rem) for rows and tables; Meta (0.8125rem, iron) is the 13px floor for functional text.
- **Label** (Departure Mono 400, 0.6875rem / 11px, +0.08em, uppercase, iron): corner labels, the chapter counter, the HUD rail, table data stamps.
- **Mono / Code** (Departure Mono 400, 13px in panels and tags, 0.86em inline, ligatures off): versions, sizes, hashes, file names, commands, panel title bars and status lines.

### Named Rules
**The Four Voices Rule.** Wordmark, display, heading-and-text and mono never borrow each other's job. The logo is never set in Bodoni, the headline never in Archivo, a label never in Archivo, a sentence never in Departure Mono. Workbench appears only in the phosphor dimension.

**The Behind-and-Before Rule.** The home headline is one real h1. Its first line is drawn a second time in `.hero-back`, beneath the WebGL canvas, while the h1's own copy of that line turns transparent; its second line stays in front of the canvas. Without WebGL or JavaScript, `.hero-back` is hidden and the h1 shows both lines itself.

**The Eleven Pixel Rule.** Departure Mono is drawn on an 11px grid: labels sit at exactly 11px, mono data at 13px, never in between. Measurements (versions, sizes, dates, hashes) are always mono.

## Layout

A 1320px container with fluid gutters (16px to 40px) and a 12-column grid for inner pages. Sections are separated by a single hairline and clamp(64px, 7.5vw, 112px) of padding. Page heads sit on the drafting sheet: a 24px-cell grid with a heavier line every 96px, registered to the content column's left edge and fading out before the reading text; it drifts slower than the page as a parallax layer.

The home page is a story over a fixed stage. The 3D bench fills the viewport behind it at z-index 0; the story column scrolls above at z-index 1 and passes pointer events through except on text and controls. The opening fills the first viewport as a five-row grid: corner labels at the top (what the bench is, left; how to touch it, right), headline line one, the anvil's space, headline line two set flush right, then the claim and Download bottom left and channel, version and date bottom right. Each later chapter is a 5fr/7fr grid of copy and panel; on the full tier a chapter holds for 130vh with its copy sticky at header + 10vh, and on the lite tier for 120vh. The bench steps back to 38% opacity in the chapters the content leads (CLI, limits, get).

Responsive: the header's chapter counter leaves under 1180px, the nav becomes a full-height sheet under 1080px, chapters go single-column under 960px with a flat 55% ground veil over the bench behind the copy, the HUD leaves under 760px, and the corner label on the left leaves under 620px. The headline lines stay on one line each inside 16px gutters.

## Elevation & Depth

Depth comes from the bench, not from the page. Content surfaces are solid smoked steel (ink-1 at 94%) with a hairline edge and one long, soft drop shadow that reads as a plate lifted off a dark bench. There is no frosted glass in the content: the panel blur token is `none`. Blur survives only on chrome that floats over the moving 3D scene, where it serves legibility: the sticky header (ink-2 at 74%, 14px blur) and the bench tooltip (8px).

### Shadow Vocabulary
- **Plate drop** (`box-shadow: 0 30px 60px -30px rgba(0, 0, 0, 0.85)`): every panel, note and download card on the dark ground.
- **Paper drop** (`box-shadow: inset 0 1px 0 rgba(255,255,255,0.6), 0 18px 36px -24px rgba(28,25,22,0.35)`): the same plate inside a paper band.
- **Machined key** (`box-shadow: inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -3px 0 rgba(0,0,0,0.22), 0 10px 24px -14px rgba(0,0,0,0.9)`): the primary button, lit from above with a darker lower edge; deepens on hover, flattens on press.
- **Loose plate** (`box-shadow: inset 0 1px 0 rgba(236,233,226,0.08), 0 30px 60px -24px rgba(0,0,0,0.85)`, held `0 44px 80px -28px`): a panel pulled off the bench.

### Named Rules
**The Smoked Steel Rule.** A panel is a solid plate: ink-1 at 94%, a rule-2 hairline, a 4px corner, the plate drop. No backdrop blur, no gradient face, no glow on the dark ground.

**The Stage Holds the Depth Rule.** The only real depth on the site is the WebGL bench. Page layers do not fake it with stacked translucency.

## Shapes

Machined, not soft. Controls (buttons, tags, inputs, panel buttons, choice tiles) take a 2px corner; panels, command wells, trays and screenshots take 4px; inline code and keycaps 3px. There are no pills. Round shapes are kept for indicators: the 7px API LED. Channels are marked by a 7px square, and the current nav page by a 5px square turned 45 degrees, the mark's crimson piece in miniature. Records are drawn as ruled ledgers (a top hairline per row, title left, meaning right, an arrow that travels on hover), never as cards.

## Components

### Buttons
Machined keys with a measurement segment.
- **Shape:** 2px corners, a 1px edge, 48px tall (38px small, 60px large).
- **Primary:** forge fill under white Archivo 500, a darker edge mixed 70% toward black, the machined key shadow. It can carry the file size in a mono segment of its own, split by a hairline.
- **Hover / Focus:** primary lifts 2px and darkens to the hover fill; its download arrow drops and returns. Press sinks 1px. Focus is a 2px amber outline at 3px offset. Under reduced motion the lift and the arrow are off.
- **Ghost:** a rule-3 outline over a 40% ground; on hover the edge turns bone and its arrow travels 3px.
- **Text link with arrow:** an underline that draws in from the left and an arrow that travels.

### Chips
- **Style:** the tag is a 28px mono strip with a rule-2 edge and 2px corners, used for the header's release; a channel is a coloured 7px square and its name (sage stable, amber beta, crimson-text dev).

### Cards / Containers
- **Corner Style:** 4px.
- **Background:** smoked steel (ink-1 at 94%); on paper, a lighter sheet.
- **Shadow Strategy:** the plate drop (see Elevation & Depth).
- **Border:** 1px rule-2.
- **Internal Padding:** clamp(22px, 3vw, 40px) for download panels; 14px 16px for notes and command wells.
- **Bench panels:** the home page's working IDE panels (editor, build log, machine, debugger) have a 38px mono title bar (name in bone, location in iron, actions right), a body, and a 26px mono status line, each split by a rule hairline. A command inside a panel is a recessed ink-0 well with no edge.

### Inputs / Fields
- **Style:** choice tiles for channel and system: a 2px-corner tile with a rule-2 edge, Archivo label left and mono value right.
- **Focus:** a 2px amber outline at 2px offset.
- **Selected:** the whole edge turns crimson and the face tints 9% crimson.
- **Command wells:** ink-1, rule-2 edge, 4px corner; long commands wrap with a 4ch hanging indent; the prompt is hot text; a Copy segment on the right turns sage with a check when done.

### Navigation
- **Header:** a 64px sticky ruled bar across the full width: wordmark left, nav (Archivo 500, wdth 108, 0.875rem, graphite), the chapter counter, the release tag and a small primary Download. Links underline from the left on hover; the current page keeps the line and carries the crimson square. A 1px crimson hairline along the lower rule fills with reading progress (scroll timeline).
- **Chapter counter:** on the home page only, a Departure Mono label that names the chapter the bench is on, as `03 / 09 Build` with the name in bone. Hidden under 1180px and empty elsewhere.
- **Phone menu:** a solid ink-1 sheet under the bar, its pages set in the display italic at 2.4rem over hairline rows.
- **Footer:** ink-1, three link columns, the claim, the cast nameplate, and a 34px mono status bar in the manner of the app's own (API health LED, channel and version, data date, path, the command palette).

### The Bench (signature)
The home page's one WebGL scene, fixed behind the story (Three.js, loaded at idle after first paint, with the model fetched alongside).
- **Objects:** the anvil (modelled from the mark), the 512 bytes as 64 blocks, the hammer, a floppy disk, and the 51 Go packages. At rest the bytes lie as one flat 8 by 8 billet on the anvil's face; build forges them into an ingot, boot draws them into the disk, debug lifts them by row. In the Go chapter the packages orbit the bench as standing billets, network packages in amber.
- **Light:** a hemisphere fill, a warm key (#ffeedd, 2.9) from upper left front, a cool rim (#b4c8d6, 1.6) from behind right, the ingot's own crimson point light on the face, a soft studio environment for the steel, ground-coloured fog from 12 to 30 units, a soft contact shadow, and the drafting grid laid as the floor.
- **Camera:** 30 degree lens, one station per chapter, held through most of the chapter and blended to the next near its end; a slight pointer parallax; drag, pinch, Ctrl+wheel, HUD and arrow keys turn and zoom, easing back to the story on scroll. Sparks fly only when the anvil is struck.
- **HUD:** bottom right, shown only in the edit to debug chapters: a chapter rail (Departure labels, crimson underline on the current one) and a tray of 32px controls (turn, zoom, reset; 44px on coarse pointers).
- **Tiers:** full (fine pointer, 1100px or wider: choreography, panels lifted into 3D, antialiasing, 90 sparks); lite (touch or narrower: the scene and choreography, panels stay in the page, 48 sparks); still (reduced motion, or under 4 GB memory or 4 cores: one still view the visitor may turn, no station blending, no parallax); none (no WebGL or Save-Data: the page as written, complete on its own).

### Easter Eggs
- **Loose panels:** grab a lifted panel by its title bar and it comes off the bench, falls under gravity, bounces and settles at the foot of the screen, still working, piling on others. Each grab tints its edge the next colour of the mark (crimson, amber, sage, bone); a hard landing flashes the edge amber. "Tidy the bench" or a double-click sends them home.
- **The hammer:** carry the hammer and let go, or press B anywhere outside a text field: the screen cracks from the hit and heals after 9 seconds; Esc mends it at once. A second blow while cracked shatters the glass into falling shards and drops the visitor into the phosphor dimension.
- **The phosphor dimension:** amber tokens, Workbench (SCAN 55, BLED 35) for display and page titles, Departure Mono for everything else, scanlines over all, the bench redrawn as glowing wireframe. Remembered per visitor; "Back to the forge" in the HUD shatters back. Under reduced motion the return is instant and the cracks draw without travel.

## Do's and Don'ts

### Do:
- **Do** keep the anvil dead centre of the opening and the billet the only hot thing in the frame.
- **Do** set the home headline as one h1 with line one behind the canvas (`.hero-back`) and line two in front, and hide the back copy whenever the bench is not drawing.
- **Do** give each of the four voices its one job: stencil outlines for the name, Bodoni Moda Italic for display, Archivo for headings (expanded caps) and reading, Departure Mono for labels, data and code.
- **Do** build panels as solid smoked steel: ink-1 at 94%, a rule-2 hairline, a 4px corner, the plate drop.
- **Do** draw records as ruled ledgers with hairline rows, and put every measurement in mono.
- **Do** keep scroll motion to CSS scroll timelines that move, never fade, text, and switch all of it off under reduced motion.
- **Do** use amber for focus and live signals, sage for success, and crimson for heat and the primary action.

### Don't:
- **Don't** add a second hot colour, or use crimson as a background wash or decorative fill.
- **Don't** use amber for decoration; if it is amber, it is live.
- **Don't** set the wordmark in a live font or in the display face; it is the stencil outline from `wordmark.py`.
- **Don't** use Workbench, scanlines or text glow outside the phosphor dimension.
- **Don't** frost content surfaces with backdrop blur; blur belongs only to chrome floating over the moving bench (header, tooltip).
- **Don't** put ambient particles or floating decorative objects in the scene; sparks fly only on a strike, and bytes move only when they mean something.
- **Don't** use colour gradients or glow on the dark ground; the only gradients are the floor's falloff, the ingot's light and the hairline drawing of grids and underlines.
- **Don't** round controls into pills or panels past 4px.
- **Don't** set labels between 11px and 13px or sentences in mono.
