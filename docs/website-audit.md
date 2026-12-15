# PyxForge website design audit

Dec 15, 2026

## Verdict

The site has a genuinely strong idea and does not yet deliver it. The idea is one particle system that turns into each stage of the pipeline: anvil, source code, flames, disk platter, memory grid, then back to the anvil. In practice it reads as a dev build. The 3D pins itself to the right edge and gets cropped, five typefaces compete, and every drag selects the page in crimson. Content is also clipped past the right edge of the viewport on almost every screen.

The copy is the best part of the site. It is specific and technical ("stops it at 0x7C00", "64 columns of 8 bytes, the signature in amber"), and it is not generic AI copy. The presentation around it is what makes the site look generic. Fix the visual system and you'll have something distinctive. Polishing individual effects won't get you there.

**Biggest single problem:** the page is wider than the viewport. Headlines ("TAKE IT OFF THE ANV…", "NOT A PLATFO…"), the nav's GitHub link, the section counter and the download row are all cut off at the right edge.

**Second biggest:** the particle object is the hero, and it is never shown whole, centred or sharp.

## How this audit was done

- I watched the 69-second screen recording (1920×1080, 60 fps) at 1 frame per second throughout. I watched at 4 frames per second through the fast-scroll stretch (0:50–0:57) and studied 18 full-resolution stills.
- The recording covers: home sections 01–09 and the footer, a fast scroll back up, then the Download, Install, Releases, Docs, Architecture and About pages.
- **Every finding below is confirmed by the video only.** I did not have the source code. No folder from your computer was connected, so nothing is marked "confirmed in code". Where I name a likely technical cause, it is labelled **Suspected cause** and should be verified in the repo.
- Timestamps (m:ss) point to the moment in the recording where each problem is visible.
- The recording runs Chrome in fullscreen at 1920 px wide, so all layout findings are for a 1920×1080 desktop. Mobile and tablet were not shown and are not audited.

## A. Overall visual design

**Issue #01: Content overflows the right edge of the viewport on almost every screen**

- Location: The whole site. Visible at 0:03 (nav counter "01/09 ▏"), 0:46 ("Everything the scripts do…" cut off), 0:50 ("TAKE IT OFF THE ANV"), 0:60 (Releases intro and From/To selector), 1:04 ("NOT A PLATFO").
- Observation: Text, the release-compare "To" selector, the nav's trailing GitHub link ("09/09 GI") and every 3D object are sliced off at x = 1920. The nav counter on the right never fully shows.
- Why it is problematic: Clipped headlines are the clearest sign of an unfinished site. A visitor reads "OFF THE ANV" and "NOT A PLATFO" before they read anything else.
- Severity: Critical.
- Recommended fix: Find the element that is wider than the viewport. Run `document.querySelectorAll('*')` filtered by `el.getBoundingClientRect().right > innerWidth` in the console. Suspected causes: a container sized with `100vw` (which includes the scrollbar), a fixed-width grid track, or rotated or translated panels (the tilted editor card) extending the scroll width. Use `width: 100%` and `max-width`, clamp grid tracks with `minmax(0, 1fr)`, and put `overflow-x: clip` on the root only as a last guard, not as the fix.
- Expected result: Every headline, the nav and the CTA row sit inside a 1920 px viewport with a consistent right margin that mirrors the 340 px left text edge.

**Issue #02: The composition is a narrow text column on the left with the visual jammed against the right edge**

- Location: Sections 01–08 (0:03–0:48).
- Observation: Text always starts at x ≈ 340 and ends near x ≈ 1180. The 3D object sits at x ≈ 1300–1920+ and is cropped. The middle of the screen (≈ 900–1300 px) is empty in nearly every frame. At 0:20 the top 60% of the screen is solid black, with the heading pushed to the bottom.
- Why it is problematic: The object you built the site around is treated like a decoration bleeding off the page. The screen has no focal point, and the eye bounces between a text block and a cropped blob.
- Severity: High.
- Recommended fix: Use a 12-column grid with 96 px outer margins. Give the 3D canvas a dedicated region: columns 6–12, fully inside the viewport, with the object centred in that region and filling about 70% of its height. Text takes columns 1–5. Vertically centre each chapter's text block on the pinned frame instead of letting it drift to the bottom.
- Expected result: Each chapter reads as one composed frame: copy on the left, the whole morphing object on the right, nothing cropped, no empty top half.

**Issue #03: The pinned chapters leave long stretches of dead black screen**

- Location: 0:07–0:08 (section 02 entering), 0:20 (section 04), 0:26 (section 05).
- Observation: Each chapter's heading arrives at the bottom third, with 400–600 px of black above it. The scroll distance between chapters is long relative to the content.
- Why it is problematic: Scrolling through emptiness reads as "the page is broken or still loading", not as pacing.
- Severity: High.
- Recommended fix: Shorten each pinned chapter to about 120–150 vh of scroll. Start the next chapter's text entering as the previous one leaves (overlap 20–30%). Never have a scroll position where neither text nor object is on screen.
- Expected result: Continuous storytelling: something meaningful is in view at every scroll position.

**Issue #04: Four different visual languages for one product**

- Location: Home (point-cloud 3D, 0:03), feature cards (dark outlined cards, 0:30), About (flat cream 2D anvil with red and amber diamonds, 1:04), Docs and Releases (grid-paper background, 0:60).
- Observation: The 3D anvil is a speckled grey point cloud. The About anvil is a flat solid cream vector shape. The logo is a third, simplified glyph. Subpages get a faint grid background that the home page doesn't have.
- Why it is problematic: The anvil is your mascot and it looks different on every page, which reads as several projects stitched together.
- Severity: High.
- Recommended fix: Define one anvil silhouette and derive every representation from it: the logo glyph, the About illustration, the particle-cloud target mesh and the favicon. Choose one background treatment (see Issue #05) and use it everywhere.
- Expected result: The anvil is recognisable as the same object at 16 px and at 900 px, in 2D and in 3D.

**Issue #05: The grid-paper background appears on subpages only, and too faintly to mean anything**

- Location: Releases, Docs, Architecture, About (0:59–1:05).
- Observation: A barely visible square grid sits behind subpage content. The home page is flat #0b0a09.
- Why it is problematic: At this opacity it reads as compression noise, not a deliberate surface. Its absence on the home page breaks continuity when you navigate.
- Severity: Low.
- Recommended fix: Either remove it, or make it a meaningful 8 px baseline grid at about 4% opacity on every page, aligned to the type baseline.
- Expected result: A consistent surface across the home page and subpages.

**Issue #06: Red is used for everything, so nothing is emphasised**

- Location: The progress bar under the nav, chapter number chips, the "DEBUG." hero word, the download button, the selection colour, the Explorer highlight, the 3D hot-metal patch, the active-nav diamond, the "Development" channel label.
- Observation: There are at least three reds: pink-red #e85a7a-ish ("DEBUG."), crimson (button and selection) and a deeper blood red (on the anvil). Red also marks errors in the terminal demo.
- Why it is problematic: The accent has no single meaning. The hero's pink doesn't match the button's crimson, which looks like a mistake.
- Severity: Medium.
- Recommended fix: One accent (crimson) reserved for the primary action and the "hot" state. One secondary (amber) reserved for addresses, values and signatures, which you already use well for 0x7C00. Error red must be a distinct hue from the brand accent, or it must never appear beside the CTA.
- Expected result: When a visitor sees crimson, it means "act here" or "this is hot". Amber means "a value".

## B. Typography

**Issue #07: Five typefaces on one page with no system between them**

- Location: Hero (0:03), section headings (0:09), feature cards (0:30), chips (0:09), logo.
- Observation: (1) A geometric display face with pixel-stepped punctuation in the hero ("EDIT, BUILD, BOOT, DEBUG.") and on CTA and subpage titles. (2) A very wide extended grotesk for section headings ("IT WRITES IN ITS OWN EDITOR."). (3) A pixel bitmap mono for chips and 0x7C00. (4) A neutral sans for body copy. (5) A code mono, plus a condensed face in the "PYXFORGE" logo.
- Why it is problematic: Each face is reasonable alone, but together they make every section look designed by a different person. This is the main reason the site reads as "AI-generated": it's a pile of trendy faces with no hierarchy rule.
- Severity: Critical.
- Recommended fix: Use three families, each with one job. Display: one face, used only for chapter titles. Text: one sans for body and UI. Mono: one mono for code, values and labels. The pixel style becomes a treatment (see Issue #10), not a sixth font. The full system is in "Typography and button redesign" below.
- Expected result: Hierarchy comes from size, weight and case inside a small system, not from switching typefaces.

**Issue #08: Two different display faces inside a single headline**

- Location: About ("A FORGE," geometric, "NOT A PLATFORM" wide grotesk in grey, 1:04), Releases ("EVERY BUILD," → "ON THE RECORD.", 1:00), Install ("ONE COMMAND." → "CHECKED BEFORE IT RUNS.").
- Observation: Line 1 and line 2 of the same heading use different families, widths and colours.
- Why it is problematic: It reads as a font-loading failure, as if the second line fell back.
- Severity: High.
- Recommended fix: Keep one family per headline. If you want the two-tone rhythm, change only the colour (bone → 40% bone) or the weight, never the family.
- Expected result: Subpage titles look intentional and stable.

**Issue #09: The hero headline has the weakest type on the page**

- Location: Hero, 0:03.
- Observation: "EDIT, BUILD, BOOT, DEBUG." is set in a light-to-regular geometric face at about 150 px. Section 02 onwards uses a heavy extended face. The hero is visually lighter than the chapter titles that follow it. The supporting line ("Built with Go. Engineered for developers") is cut off by the fold at y = 1075.
- Why it is problematic: The first headline should be the strongest. The tagline under the fold means the hero has no explanation and no action.
- Severity: High.
- Recommended fix: Set the hero in the same display face as the chapters at its heaviest weight. Use a tighter leading (0.88) so the four words take about 520 px of height, not 560. Move the subline and two CTAs into the first viewport (see Issue #26).
- Expected result: A hero that is clearly the loudest moment on the page, with its explanation and download button visible without scrolling.

**Issue #10: Pixel-stepped commas and periods in a smooth geometric face**

- Location: Hero commas (0:03), "A FORGE," (1:04), "EVERY BUILD," (1:00).
- Observation: The commas are drawn as 2–3 square pixel blocks attached to smooth, antialiased letters.
- Why it is problematic: The idea (smooth editor, bitmap underneath) is good, but here it reads as a rendering glitch, especially when the comma is a different visual weight from the letters.
- Severity: Medium.
- Recommended fix: Either commit to it as a system (the final glyph of every display headline "resolves" from pixel to vector on reveal, driven by the same particle shader), or drop it. As one-off glyphs it looks broken.
- Expected result: The pixel motif means "low-level" consistently, or it is gone.

**Issue #11: Letter-spaced pixel chips ("0 2   E D I T") are hard to read**

- Location: Every chapter label (0:09, 0:20, 0:26, 0:50).
- Observation: Each character sits in its own bordered box with wide gaps between boxes. "GET IT" reads as "G E T   I T".
- Why it is problematic: The boxed-letter treatment slows reading and adds 9–10 bordered rectangles of visual noise per chapter. Every chapter repeats it, so it becomes wallpaper.
- Severity: Medium.
- Recommended fix: Use one boxed number ("02") in mono, followed by the label in uppercase mono at 13 px with 0.08em tracking and no boxes. Reserve the box for the number only.
- Expected result: Labels that read at a glance and frame the chapter without competing with the headline.

**Issue #12: Heading tracking and leading on the extended face are too tight at three lines or more**

- Location: "ONE PROJECT FILE DRIVES THE BUILD." (0:16), "THE COMMAND LINE IS THE SAME PROGRAM." (0:43).
- Observation: Leading is about 0.95 on an extended face. Ascenders and descenders nearly touch ("PROJECT" → "FILE"). Four-line headings become a dense block.
- Why it is problematic: Extended faces need slightly more air than condensed ones. At four lines this one becomes a texture.
- Severity: Low.
- Recommended fix: Use leading 1.0–1.02 on the extended face, cap chapter headings at three lines by rewriting ("The CLI is the same program."), and use −0.01em tracking.
- Expected result: Headings scan in one glance.

**Issue #13: Body copy fades out mid-sentence on reveal**

- Location: Section 02 (0:09: "…and every file in the tree opens." is dimmed), section 08 (0:47).
- Observation: The paragraph reveals word by word or line by line, and the tail sits at about 20% opacity while the visitor is reading it.
- Why it is problematic: The visitor reads faster than the animation. Reading is blocked by a decorative effect.
- Severity: Medium.
- Recommended fix: Reveal headlines with motion. Body copy appears whole in a single 300 ms fade at most, triggered when it enters the viewport, never driven by scroll position.
- Expected result: Copy is always fully legible by the time the eye gets to it.

**Issue #14: Small captions and footnotes are too low-contrast**

- Location: "Here: NASM assembles boot.asm…" (0:16), "Every key of the project file…" (0:43), the footer copyright (0:46), the LIMITS table right column (0:47).
- Observation: About 14 px grey text at roughly 45% luminance on near-black. Under the tilted editor card it drops to unreadable (0:26: "In points: memory from 0x7C00…" is hidden).
- Why it is problematic: These captions explain what the 3D object actually is, which is your best storytelling, and they're the least readable text on the page. They likely also fail WCAG AA (4.5:1).
- Severity: Medium.
- Recommended fix: Set captions at 15 px, line-height 1.5, colour at least #9a948c on #0b0a09 (about 6:1). Give the caption a mono "FIG. 03" prefix so it reads as an annotation of the object.
- Expected result: The object and its explanation read as a captioned figure.

## C. 3D components and the anvil

What the video shows: a single point cloud that morphs into a target shape per chapter. The targets are hammer-on-anvil (01), source text (02), red flames over coals (03), a disk platter (04), a memory grid (05), clouds (06), TV static (08), and back to the anvil (09, footer). The concept is the strongest thing on the site. The execution is the weakest.

**Issue #15: Particles are large flat squares, so every shape looks like sponge or noise**

- Location: Every 3D frame. Clearest at 0:03 (anvil body), 0:30 (clouds), 0:50 (anvil).
- Observation: Points render as opaque screen-aligned squares of about 6–10 px with no size attenuation, no soft edge and no per-point shading. Density is uneven, with holes through the anvil body at 0:05.
- Why it is problematic: This is the "blurry, unfinished" look you noticed. Large square points have no edges or silhouette, so the eye can't read the form. They look like a JPEG artefact, not a crafted object.
- Severity: Critical.
- Recommended fix: In the points shader, set `gl_PointSize` to about 1.5–3 px × devicePixelRatio, with perspective attenuation. Use round points (discard outside r = 0.5 in the fragment shader) with a 1 px smoothstep edge. Raise the count 3–5× (to about 60–120k on desktop), sampled by surface area from the target mesh (MeshSurfaceSampler) so there are no holes. Add per-point Lambert shading from the sampled normal so the form has light and shadow.
- Expected result: A fine, dense, metallic "forged from dust" surface with a crisp silhouette, readable as an object at a glance.

**Issue #16: The canvas looks under-resolved and soft**

- Location: All 3D frames, especially edges at 0:05 and 0:20 (platter rings).
- Observation: Edges of the cloud are blocky at the macro level, and the platter rings stair-step.
- Why it is problematic: It reads as rendering at a low pixel ratio and being upscaled.
- Severity: High.
- Recommended fix: Suspected cause: `renderer.setPixelRatio(1)` or a canvas sized smaller than its CSS box. Use `setPixelRatio(Math.min(devicePixelRatio, 2))`, size the drawing buffer from `getBoundingClientRect()` on resize, and lower the particle count on low-end GPUs rather than the resolution.
- Expected result: Pixel-sharp particles on a 1080p and a 4K display.

**Issue #17: The anvil's geometry is wrong**

- Location: Hero (0:03), section 09 (0:50), footer (0:46).
- Observation: The horn is a thin, flat, almost horizontal wedge. The body is a slab with no waist and no heel. The feet aren't shown. The "face" is a flat cream rectangle. There is no hardy or pritchel hole, no step between face and horn, and no chamfered edges.
- Why it is problematic: The silhouette looks like a cartoon or a generic primitive. Anyone who knows anvils reads it as wrong, and everyone else reads it as "generic".
- Severity: High.
- Recommended fix: Model a London-pattern anvil in Blender at real proportions: horn about 35% of total length with a conical taper that curves down; a step down from the face to the horn; face about 25% of the height; a waist about 55% of the face width; flared feet; hardy (square) and pritchel (round) holes in the heel; 2–4 mm bevels on every edge (these bevels catch light and sell the material). Export a low-poly GLB (≤ 5k triangles) used only as the particle sampling target.
- Expected result: An unmistakable, beautiful anvil silhouette that reads at any size.

**Issue #18: The hammer is planted in the anvil like a sword in a stone**

- Location: 0:03, 0:50, 0:46.
- Observation: A T-shaped hammer stands vertically on its handle, embedded in the face, in a pool of red.
- Why it is problematic: Physically meaningless, and with the red pool it reads as a wound or spilled paint, not a forge.
- Severity: High.
- Recommended fix: Lay a cross-peen hammer on the face at about 20°, or remove it. Put the hot element on the face instead: a glowing bar of metal (the "workpiece"), which is your story. The workpiece is the code being forged.
- Expected result: A believable smithing scene with a clear hero element.

**Issue #19: The "hot metal" reads as blood or red paint**

- Location: The red patch on the anvil face (0:03, 0:50), the flames in section 03 (0:16).
- Observation: Flat saturated red (about #c00010) particles with no gradient, no emission falloff and no bloom.
- Why it is problematic: Hot metal is not red paint. It runs from black-red through orange-yellow to near-white at the core. Flat red with no emission looks like a splat. The flames at 0:16 look like red scribbles, not fire.
- Severity: High.
- Recommended fix: Drive point colour from a temperature value. Map it through a blackbody ramp (#3a0500 → #b31b00 → #ff6a00 → #ffd27a → #fff6e0) and use additive blending only for points above a heat threshold. Add a subtle shimmer (simplex noise on temperature over time). For section 03, emit sparks upward with lifetime and fade instead of morphing to static flame shapes.
- Expected result: Metal that looks incandescent, and sparks that look like sparks.

**Issue #20: The morph targets are illegible**

- Location: Section 02 (code text as particles, 0:09), 03 (flames, 0:16), 06 (clouds, 0:30), 08 (static, 0:47).
- Observation: The code text at 0:09 is blotchy ("bkits 18", "org 0x7c00" just about legible). The flames are red scribbles. The "clouds" for section 06 ("One Go program") have no evident connection to Go or to the claim. Section 08 is full-screen static.
- Why it is problematic: A morph is only as good as its targets. If the visitor can't name what the cloud became, the transition carries no meaning.
- Severity: High.
- Recommended fix: Choose targets that are (a) recognisable silhouettes and (b) literally the claim. Suggested set: 01 anvil + glowing ingot → 02 a block of 47 lines of code (set as particle text from a crisp SDF font at a size where the glyphs hold) → 03 the ingot stretched into a 512-byte strip of 64×8 cells → 04 the strip wrapping onto a platter → 05 the platter "unrolling" into the memory grid with a lit cursor at 0x7C00 → 06 everything collapsing into one solid cube (one binary) → 09 back to the anvil. Drop the clouds and the static.
- Expected result: A morph sequence that tells the edit → build → boot → debug story with no captions needed.

**Issue #21: The object is never fully on screen**

- Location: Hero (anvil cut at right and bottom, 0:03), 0:09 (code cut at right), 0:20 (platter cut on right), 0:26 (grid cut on right).
- Observation: The camera or canvas places the object's centre at about x = 1700 and lets 30–50% of it fall outside the viewport.
- Why it is problematic: You never get a "hero shot" of the thing you built. Cropping a figure by accident looks like a bug, not a bold crop.
- Severity: Critical.
- Recommended fix: Fit the camera to the target's bounding sphere per chapter: `distance = radius / sin(fov/2)` with 15% padding. Place the canvas over the right 55% of the grid (Issue #02). Use intentional crops only on one or two chapters, and make them tight and symmetrical so they read as deliberate.
- Expected result: Each state is composed and fully visible, with the cropped exceptions clearly intentional.

**Issue #22: No lighting, shadow or ground, so the object floats in a void**

- Location: All 3D frames.
- Observation: Uniform grey points, no key or rim light, no contact shadow under the anvil, no environment.
- Why it is problematic: Without light direction the form flattens. Without a ground the anvil has no weight, which defeats the point of an anvil.
- Severity: High.
- Recommended fix: Per-point shading from a key light at upper left (about 35°), a warm rim from behind (the forge glow, #ff6a00 at 30%), and a cool fill from below right at 10%. Add a soft radial contact shadow, a single blurred quad under the anvil. Let the hot workpiece act as a point light: brighten points within its radius.
- Expected result: A heavy, three-dimensional iron object lit by its own forge.

**Issue #23: Drag interaction is unclear and selects the page**

- Location: The grab cursor appears over the 3D object (0:05, 0:16, 0:26, 0:57). Dragging at 0:30–0:35 and 0:52–0:57 turns entire sections crimson.
- Observation: The hand cursor implies the object can be dragged, but the object doesn't visibly respond to the drag in the recording. The drag highlights card titles, body text and the whole terminal demo as a text selection.
- Why it is problematic: The interaction promises something and delivers a broken page. This one bug makes the site look amateurish on every drag.
- Severity: Critical.
- Recommended fix: Suspected cause: the drag handler doesn't call `preventDefault()` on pointerdown, and the canvas or its wrapper allows selection. Fix: `user-select: none` and `touch-action: none` on the canvas wrapper, `setPointerCapture` on pointerdown, and `preventDefault()` there. Then make the drag do something visible: orbit with damping (see the 3D proposal), clamped to ±35° vertical and free horizontal, springing back when released.
- Expected result: Dragging rotates the object smoothly. Text is never accidentally selected.

**Issue #24: The 3D layer bleeds into the footer and sits behind its text**

- Location: Footer (0:46).
- Observation: The point-cloud anvil renders behind the footer logo and tagline. "Built with Go. Engineered for developers." sits directly on top of the speckled anvil body.
- Why it is problematic: Text on top of a high-frequency texture is unreadable, and the footer looks like a layering accident.
- Severity: High.
- Recommended fix: End the canvas before the footer, or give the footer its own composition: a small static anvil rendered once to a texture, sitting to the right of the links, with no text overlap.
- Expected result: A clean footer with a deliberate final image of the anvil.

**Issue #25: Morph transitions dissolve into random scatter instead of travelling**

- Location: 0:22–0:24 (platter → grid), 0:47–0:48 (static → anvil), 0:54 (scatter cloud).
- Observation: Between targets, points explode into an amorphous cloud and re-form. At 0:54 the transition overlaps a pixel-dissolve on the HTML content.
- Why it is problematic: The best morphs feel like matter moving. Particles that scatter look like a loading state.
- Severity: Medium.
- Recommended fix: Pair source and target points by sorted position (for example along a Morton or Hilbert curve) so each point travels a short, coherent path. Use eased curl-noise displacement that peaks at mid-transition (amplitude about 0.15 × object radius). Tie progress to scroll with a damped spring (lerp about 0.08 per frame), not raw scroll.
- Expected result: The anvil visibly melts, flows and re-casts into each new form.

## E. Buttons and navigation

**Issue #26: The hero has no action. The first download button is about 45 seconds of scrolling away**

- Location: Hero (0:03). The first button appears in section 09 (0:46).
- Observation: The hero holds the beta tag, four words and a tagline below the fold. No button and no install command. The nav "Download" is a plain text link with the same weight as "About".
- Why it is problematic: A developer who decides in five seconds that they want it has nowhere to click.
- Severity: Critical.
- Recommended fix: Put a primary button ("Download for Windows · 30 MB") and a secondary copyable command (`irm …/install.ps1 | iex`, with a copy button) in the hero, on one row, directly under the tagline, inside the first 900 px.
- Expected result: Download is reachable in one click from the first screen.

**Issue #27: Seven equal-weight nav links, no call to action, and a clipped right side**

- Location: Nav, every frame.
- Observation: Features, Download, Install, Releases, Docs, Architecture and About are all the same size, weight and colour. On the right sit a section counter and a GitHub link that are cut off by the overflow. The logo uses a condensed pixel face that appears nowhere else.
- Why it is problematic: The nav has no hierarchy. Download and Install are near-duplicates. The one external link a developer looks for (GitHub) is invisible.
- Severity: High.
- Recommended fix: Left: logo. Centre: Features, Docs, Releases, Architecture (four links; merge Install into Download, move About to the footer). Right: GitHub with star count in mono, then a compact primary "Download" button. Nav height 64 px (currently about 96 px), with a 1 px bottom rule at 8% bone.
- Expected result: A slim, confident nav with one clear action and a visible GitHub link.

**Issue #28: The active-page indicator shifts the whole nav sideways**

- Location: Compare 0:03 with 0:59 (Releases active) and 1:04 (About active).
- Observation: The red diamond is inserted before the active item as inline content. "Docs" moves from x = 771 to 791 and "Architecture" from 861 to 881. The active item also becomes bold, which widens it.
- Why it is problematic: The nav jumps on every page change, a basic layout-shift bug.
- Severity: High.
- Recommended fix: Position the diamond absolutely (`left: -14px`) so it takes no space, and keep the font weight the same in both states. Show the active state with colour plus the 2 px underline you already have.
- Expected result: Nav items never move.

**Issue #29: The nav hover text-roll freezes half-way**

- Location: "About" at 0:40.
- Observation: The label is captured mid-animation, with the top copy shifted up and the second copy's top showing beneath, clipped.
- Why it is problematic: A rolling hover is a common effect. When it can stall half-way, it looks broken rather than refined.
- Severity: Low.
- Recommended fix: Either drop the roll and use a 150 ms colour change plus underline growth from the left, or make the roll a single transform with `overflow: hidden` on a line-height-exact wrapper and a `transitionend` reset.
- Expected result: A hover that is crisp at every frame.

**Issue #30: The download button is a generic red slab with a confusing split**

- Location: Section 09 (0:46), Download page (0:58).
- Observation: A sharp-cornered crimson rectangle, about 340×88 px, split into "↓ Download PyxForge" and a "30 MB" segment in a different font. The helper text to its right ("Everything the scripts do…") runs off-screen. On the Download page the button is a much smaller "Download .exe | 30 MB". The recording shows no hover or pressed state.
- Why it is problematic: The size segment looks like a second button. Two button sizes across pages, plus clipped helper text, make the most important control on the site the least considered one.
- Severity: High.
- Recommended fix: See "Typography and button redesign". In short: one primary button component in two sizes (48 and 56 px tall), 2 px corner radius, crimson fill, label in the text sans at 600, file size as a mono suffix inside the same hit area separated by a 1 px divider at 30% white, and real hover, pressed, focus and loading states.
- Expected result: One instantly recognisable download control used everywhere.

**Issue #31: The progress bar and section counter are redundant and unreliable**

- Location: The red line under the nav and the "0X/09" counter at top right.
- Observation: Both indicate the same thing. The counter is clipped by the overflow, shows "--/--" and "07/" partials during fast scroll (0:54), and disappears on subpages.
- Why it is problematic: Two indicators for one value, one of them visibly glitchy.
- Severity: Low.
- Recommended fix: Keep one. A better option: a vertical chapter rail on the left edge with nine ticks and the current chapter's label in mono. It doubles as navigation, since clicking a tick scrolls to the chapter.
- Expected result: One reliable, useful wayfinding element.

## D. Motion and interactions

**Issue #32: The "terminal gravity" editor card covers content once it lands**

- Location: The tilted "Editor boot-sector/boot.asm" card. It falls at 0:13–0:14, is dragged at 0:40, and rests at the bottom edge from 0:26 through the footer (0:46).
- Observation: After it falls it stays fixed at the bottom of the viewport, rotated a few degrees. It covers the debug caption (0:26), the feature-card body text (0:30: "Ch… no embedded") and the footer copyright (0:46).
- Why it is problematic: The feature is charming and should stay. But permanent occlusion of copy turns a delight into an obstacle.
- Severity: High.
- Recommended fix: Keep the physics. Give it a resting zone: once it settles, it slides into a minimised 280×44 px "tab" docked bottom-right (title bar only, still draggable, a click re-expands it). Reserve bottom padding equal to the tab height on every section so nothing sits under it. Let it collide with section edges so it can be "thrown" and caught.
- Expected result: The gravity toy stays, and it never hides text.

**Issue #33: The feature-card strip scrolls sideways under a sliding screenshot**

- Location: Section 06 (0:28–0:38).
- Observation: Four cards translate horizontally as you scroll vertically. Card 01 is already off-screen left by 0:35. An app screenshot slides in from the right with a pixel-dissolve edge and covers cards 03–04. A "not-allowed" cursor appears over the screenshot.
- Why it is problematic: Three motions at once (vertical scroll, horizontal card track, screenshot entry) and nothing is fully readable. The not-allowed cursor implies a disabled control.
- Severity: High.
- Recommended fix: Show the four cards as a static 4-column row (or 2×2), fully visible. Give the screenshot its own chapter (see Issue #41). Remove `cursor: not-allowed` from decorative layers. Use `pointer-events: none` instead.
- Expected result: Four claims readable at once. The product screenshot gets its own clean moment.

**Issue #34: Tearing during fast scroll and ghosting between pages**

- Location: 0:54 ("Inside the binary" panel), 1:00 (Releases page).
- Observation: At 0:54 text is split into horizontally offset slices and partially dissolved, so it is unreadable for about 500 ms. At 1:00 the previous page's heading ("ONE COMMAND. CHECKED BEFORE IT RUNS.") ghosts at about 20% behind "EVERY BUILD, ON THE RECORD.".
- Why it is problematic: Glitch-as-transition only works when it's short, deliberate and on clean frames. Here it looks like a rendering fault, and the page crossfade shows two layouts at once.
- Severity: Medium.
- Recommended fix: Page transitions: fade the old page fully out (120 ms) before the new page fades in (180 ms), or use a single wipe. Never overlap. Scroll-linked glitch: cap it to one designated moment (see "Screen-break effect") and render it on a canvas snapshot, not on live DOM text.
- Expected result: Clean page changes, with the glitch reserved for one meaningful beat.

**Issue #35: Five unrelated motion languages with no shared timing**

- Location: Across the page.
- Observation: Particle scatter-morph (3D), word-by-word text fade (0:09), pixel-dissolve image entry (0:33), physics fall (editor card), slice glitch (0:54) and crossfade (1:00). Each has its own easing and duration.
- Why it is problematic: Motion is part of the visual identity. Five systems read as five demos.
- Severity: Medium.
- Recommended fix: Define three motion tokens. `snap` (120 ms, cubic-bezier(.2,0,0,1)) for UI. `settle` (420 ms, cubic-bezier(.16,1,.3,1)) for reveals. `forge` (scroll-scrubbed, spring-damped) for 3D only. One signature transition (the pixel resolve, Issue #10) is used for headings everywhere. Respect `prefers-reduced-motion` by making the 3D cross-fade between states and turning off scrubbing.
- Expected result: Motion that feels authored by one hand.

## F. Layout and responsiveness

Only a 1920×1080 desktop appears in the recording. Responsive behaviour below that width is not audited and should be tested at 1440, 1280, 1024, 768 and 390 px once the overflow (Issue #01) is fixed.

**Issue #36: Section 06's headline is overrun by its own cards**

- Location: 0:27–0:28.
- Observation: "ONE GO PROGRAM. NOTHING BETWEEN YOU AND YOUR TOOLS." is still on screen when the card track slides over it. Cards "One program" and "No browser" overlap the headline's lower lines.
- Why it is problematic: Overlapping type and cards is the most visible kind of layout collision.
- Severity: High.
- Recommended fix: The headline exits (opacity and −40 px) before the cards enter, or the cards sit below the headline in normal flow (see Issue #33).
- Expected result: No two text layers ever overlap.

**Issue #37: Feature cards are 60% empty and repeat the chapter-numbering motif**

- Location: 0:30.
- Observation: Each card is about 550×600 px. The "02 / 04" index sits at the top, the title at mid-height, and the body is pushed to the bottom edge and partly hidden. Titles switch to sentence case in the extended face, the only place it is used that way.
- Why it is problematic: The empty top half carries no information, and the third numbering system (chapter chips, page counter, card index) adds noise.
- Severity: Medium.
- Recommended fix: Cards about 300 px tall. Title at the top (24 px display, sentence case, applied consistently to all cards), 2–3 line body below, one proof number in mono at the bottom ("1.4 s cold start", "0 web runtimes", "1 binary"). Drop the "02 / 04" index.
- Expected result: Dense, scannable proof points.

**Issue #38: Install commands on the page point to localhost**

- Location: Section 09 (0:50), Install page (0:58).
- Observation: The PowerShell command reads `irm http://localhost:8787/install.ps1 …`.
- Why it is problematic: If this ships, every install command on the site is broken. It's also a trust signal: a visitor who sees localhost in an install script will close the tab.
- Severity: Critical, unless this recording is of a local dev server. Even then, verify that the production build substitutes the real origin.
- Recommended fix: Generate the host from the deploy configuration (for example `import.meta.env.PUBLIC_SITE_URL`). Add a build-time check that fails if `localhost` or `127.0.0.1` appears in rendered HTML.
- Expected result: Copy-pasteable commands that work.

**Issue #39: The "Get it" chapter crams three components into a clipped right column**

- Location: Section 09 (0:50–0:52).
- Observation: The channel table (Stable / Beta / Development), the PowerShell/sh tabs with commands, and the download button stack in the right column. The column runs past the viewport edge, while the left half holds only the anvil.
- Why it is problematic: The conversion moment is the most cramped and least legible layout on the page.
- Severity: High.
- Recommended fix: Make section 09 full-width with three parts. (1) The primary download button and size, large, centred under the headline. (2) The command, one line, with a copy button. (3) A short "Other channels and platforms →" link to the Download page. Move the channel table to the Download page.
- Expected result: A decisive final call to action.

## G. Overall product experience

**Issue #40: The home page repeats every subpage, so it's long and none of the sections land**

- Location: The home page includes a release-channel table, install tabs, an "Inside the binary" package explorer (0:54) and a limits table. Each also has its own page.
- Observation: Nine pinned chapters plus a footer, at about 45 s of continuous scrolling in the recording.
- Why it is problematic: The story (edit → build → boot → debug) is lost under reference material.
- Severity: Medium.
- Recommended fix: The home page tells the story in six beats: hero, edit, build, boot, debug, get it. "Inside the binary" moves to Architecture, Limits moves to Download (as "Known limitations"), and channels move to Releases. Each beat links to its deep page.
- Expected result: A home page of about 25 s of scrolling that a visitor finishes.

**Issue #41: The real product is never shown clearly**

- Location: The real IDE screenshot appears only at 0:33–0:36, sliding, dissolving and cropped. The editor and explorer mockups (0:12) are HTML recreations.
- Observation: There's no moment where the visitor sees the full PyxForge window, crisp and still.
- Why it is problematic: It's a product site for an IDE. People want to see the IDE before they download 30 MB.
- Severity: High.
- Recommended fix: Add one "the whole thing" moment after Debug. Show a 2× resolution screenshot of the full window (Explorer, editor, terminal, QEMU tab, registers) at 1440 px wide with a 1 px bone border, no device frame, and 2–4 mono callout labels pinned to real UI regions, which highlight on hover.
- Expected result: A visitor knows exactly what they're installing.

**Issue #42: Nine chapters share one template, so the page has no rhythm**

- Location: Sections 02–08.
- Observation: Every chapter is the same: boxed number chip, all-caps extended headline, grey paragraph, object on the right.
- Why it is problematic: Repetition without variation flattens the story, and all-caps headlines on every screen become shouting.
- Severity: Medium.
- Recommended fix: Vary the layout across the beats. Edit: text left, object right. Build: full-bleed, with the byte strip running across the whole width. Boot: object centred, text below. Debug: split screen, registers left, memory grid right. Use all-caps only for the hero and the final call to action. Chapter titles use sentence case at display size.
- Expected result: A story with pace, where each beat looks like itself.

## Screen-break effect investigation

**Finding: the theme change is missing from the recording. Two fragments that look like the start of the old effect are still present.** In 69 seconds the site never leaves its dark, bone and crimson theme, and no screen fracture or shatter appears anywhere.

### What the video does show

| Time | What happens | Reading |
| --- | --- | --- |
| 0:47–0:48 | Chapter 08 ("What is not there yet"): the particle cloud spreads into full-screen TV static behind the text, then collapses back into the anvil for chapter 09. | Looks like the first half of a break effect (screen dissolves into noise) with no second half (fracture and theme swap). |
| 0:54 | During a fast scroll, the "Inside the binary" panel splits into horizontal slices offset by 10–40 px and partly dissolves. | A slice-glitch is still wired to scroll velocity, but it fires on live text and does not change any theme. |
| 0:33–0:35 | The IDE screenshot enters with a pixel-dissolve edge. | A separate effect, not the break. |

### Status against your questions

- **Completely missing?** The theme-changing part is missing from everything recorded.
- **Present but broken?** Probably partly. The static at chapter 08 and the slice-glitch at 0:54 look like surviving pieces of the effect.
- **Has its trigger disappeared?** This is the most likely explanation, but only the code can confirm it. In the recording, nothing was clicked, no key was pressed and no theme control was visible, so a click- or key-triggered version wouldn't have fired.
- **Can it be restored?** Yes. Nothing in the recording suggests a technical blocker.

### Where to look in the code (suspected causes, in order of likelihood)

1. **Reduced motion is on.** On Windows 11, Settings → Accessibility → Visual effects → "Animation effects" off makes Chrome report `prefers-reduced-motion: reduce`. If the break is gated on that query, it will never run on your own machine. Check this first, because it costs nothing.
2. **The trigger's target element was removed or renamed** in a refactor: an IntersectionObserver or scroll trigger bound to a selector that no longer matches. Search the code for `break`, `shatter`, `fracture`, `glitch`, `theme`, `data-theme` and `setTheme`.
3. **A "seen once" flag** in localStorage or sessionStorage stops it repeating. Clear site data and reload.
4. **The section got taller** (pinning changes), so a progress threshold such as `progress > 0.98` is never reached.
5. **It renders but is hidden** under the WebGL canvas or the editor card's stacking context (z-index), or the theme variables changed names so the swap applies to nothing.

If you connect the project folder, I can verify which of these it is and mark the finding as confirmed in code.

### Recommended version: "breakpoint fracture"

Restore it with a stronger reason to exist. PyxForge ships 24 themes (the "Inside the binary" panel says so). The fracture is how the site shows off theming, and it happens at the moment the story is about.

- **When:** At the debug chapter, as the memory grid's cursor lands on 0x7C00 ("and stops it at 0x7C00"). The breakpoint hit fractures the screen, once per visit. After that, a small theme control in the nav (three swatches, plus the `T` key) triggers the same effect on demand. It stays fully re-triggerable, so there is no silent replacement and it is not a one-off.
- **How it looks:** In about 40 ms the frame freezes, and hairline cracks radiate from the cursor position (a Voronoi diagram seeded around the cursor with about 18 cells). In about 400 ms, the shards drop away under the same physics as the terminal-gravity card, with slight rotation and a 1 px bone edge highlight. Behind them the page is already in the new theme. Three themes are worth shipping: Forge (current dark), BIOS (VGA blue #0000aa, grey #aaaaaa, 80×25 mono, with the 3D as amber points) and Blueprint (light paper #f3efe6, ink #1a1a1a, crimson unchanged).
- **How to build it cheaply:** Swap `data-theme` on the root while the shards cover the screen. The shards are triangles on one WebGL overlay, drawn with the outgoing theme's colours and a captured frame of the particle canvas (`toDataURL` of your own canvas, which is cheap). Never rasterise the DOM. The overlay exists only during the 600 ms effect.
- **Reduced motion:** a 200 ms crossfade between themes, no shards.

This keeps the effect you remember (distortion, break, a different visual theme) and ties it to the debug story and to a real product feature.

## Missing or broken interactions

Thirteen interactions are broken or missing. All are seen in the video; none are confirmed in code.

| Interaction | Status | Seen at | Issue |
| --- | --- | --- | --- |
| Screen-break and theme change | Missing (fragments remain) | 0:47, 0:54 | Screen-break section |
| Drag on 3D object or page | Broken: selects text crimson, no visible rotation | 0:30–0:35, 0:52–0:57 | #23 |
| 3D object rotation or orbit | Missing in effect: grab cursor shown, no response recorded | 0:05, 0:16 | #23 |
| Hover on 3D components | Missing | throughout | 3D proposal |
| Terminal-gravity editor card | Works, but covers copy once it rests | 0:13–0:46 | #32 |
| Nav hover roll | Stalls half-way | 0:40 | #29 |
| Nav active state | Shifts the layout | 0:59, 1:04 | #28 |
| Download button hover, press, focus | No states recorded | 0:46, 0:58 | #30 |
| Copy button on install commands | Missing from the visible UI | 0:50, 0:58 | #26, #39 |
| Section counter | Clipped, shows partial values during fast scroll | 0:03, 0:54 | #31 |
| Feature cards | Horizontal track hides card 01, a not-allowed cursor appears over decoration | 0:35 | #33 |
| Page transitions | Previous page ghosts behind the new one | 1:00 | #34 |
| Body-copy reveal | Text still dimmed while being read | 0:09 | #13 |

Working and worth keeping: the terminal-gravity card (with a resting zone), the in-page CLI demo with suggestion chips (`pyxforge build`, `cat pyxforge.toml`, `help`) at 0:47, the release compare selector on Releases (0:60), and the "Choose a part to see what it drives" explorer on Architecture (1:03).

## Proposed visual direction: "Workshop manual, lit by the forge"

The site should look like a hardware technical-reference manual, the kind that shipped with early PCs, printed on black stock, with one object glowing in it. That matches what PyxForge is: a tool for people who read datasheets and care where 0x7C00 is. It is also the opposite of a SaaS landing page: no gradients, glass, floating cards or glow on UI.

### Principles

1. **One hot thing per screen.** Everything is iron, soot and bone except one element: the workpiece in the 3D, or the primary button. Heat means focus.
2. **Figures, not decoration.** The 3D is always a captioned figure ("FIG. 03 — boot.bin, 512 bytes, 64×8"). It exists to show the thing the copy describes.
3. **The grid shows.** A visible 12-column structure, hairline rules at 8% bone, mono labels pinned to grid lines. Precision is the aesthetic.
4. **Real artefacts over mockups.** Real code, real terminal output, real screenshots at 2×. Your copy already does this; the visuals should match it.
5. **Motion is mechanical.** Things settle, snap and fall with weight. Nothing floats or bobs.

### Colour system

| Token | Hex | Use |
| --- | --- | --- |
| iron | #0B0A09 | Page background |
| soot | #15130F | Panels, code blocks, cards |
| rule | #ECE6DA at 8% | Hairlines, grid, borders |
| bone | #ECE6DA | Primary text, headlines |
| ash | #9A948C | Secondary text and captions (about 6:1 on iron) |
| crimson | #D7263D | Primary action, active state, the hot element. Never used for text blocks |
| amber | #F2A93B | Values, addresses, signatures, numbers in mono |
| fault | #FF5A4E | Errors in terminal and demo output only |
| heat ramp | #3A0500 → #B31B00 → #FF6A00 → #FFD27A → #FFF6E0 | 3D incandescence only |

Delete the pink #E85A7A "DEBUG." colour, the blood red on the anvil and the crimson text selection. Selection becomes bone at 20% with iron text.

### Surface and layout

- One background everywhere: iron, plus an optional 8 px baseline grid at 4% on reference pages (Docs, Releases, Architecture) only.
- 12-column grid, 96 px outer margins at 1920, 64 px at 1440, 24 px on mobile; 24 px gutters; max content width 1728 px.
- Hairline rules, not boxes: sections separated by a full-width 1 px rule with a mono label sitting on it ("— 03 BUILD —————").
- Corner radius: 2 px on controls, 0 on panels and figures.

### Section transitions

Each chapter hands its object to the next. The particle morph is the transition, so there are no wipes or fades between home sections. The rule line with its mono label slides in as each chapter starts. Between pages, a 120 ms out and 180 ms in fade. The screen-break is the one dramatic transition, used for themes.

## 3D experience redesign

**Decision: keep the particle-morph concept, replace the anvil model and the morph targets, and rebuild the renderer.** The concept (one body of matter forged into each stage of the toolchain) is original and fits the name. A static hero model would be a step backwards. What fails is the asset quality, the rendering and the choice of targets. The anvil stays as the brand object, re-modelled properly (Issue #17).

### The material story: cold → hot → cast → cool

The particles carry a temperature value, and the story is told through heat:

- **Hero:** a cold iron anvil (bone-grey points with per-point shading), a small ingot on the face starting to glow.
- **Edit:** the ingot lifts and unfolds into the 47 lines of boot.asm, still warm amber at the edges.
- **Build:** the code is struck. The hammer comes down once (scroll-scrubbed), sparks fly, and the text compresses into a white-hot strip of 512 cells (64×8). The last two cells (the 0x55AA signature) stay amber.
- **Boot:** the strip cools from orange to bone as it wraps onto a disk platter as sector 0. The platter spins up.
- **Debug:** the platter unrolls into a memory grid from 0x7C00. A single crimson cell marks the instruction pointer. The breakpoint fracture fires here.
- **Get it:** everything falls back into the anvil, now with a finished, cooled bar on it.

This gives you realistic material transitions with a reason to exist: heat equals work being done.

### States and interaction per chapter

| Chapter | Target shape | Camera | What you can do |
| --- | --- | --- | --- |
| 01 Hero | Anvil + glowing ingot | 3/4 view, slightly low, object fills 70% of canvas height | Drag to orbit. Hover anvil parts for labels |
| 02 Edit | 47 lines of code as particle text | Straight on, slight tilt | Hover a line: it brightens and the matching line highlights in the HTML editor mock |
| 03 Build | 64×8 byte strip, signature in amber | Low and wide, strip spans the canvas | Hover a cell: mono tooltip with offset, byte and the instruction it belongs to |
| 04 Boot | Platter with sector 0 lit | Top-down, rotating to 3/4 | Drag to spin the platter. Sector 0 stays readable |
| 05 Debug | Memory grid from 0x7C00, IP cell in crimson | Isometric | Hover cells for address and value. Step button moves the IP one instruction |
| 09 Get it | Anvil + finished bar | Matches the hero, closer | Drag to orbit. Click the bar to download |

The hover data is real. It comes from the actual boot.bin and boot.lst you already ship in the example, which is what separates this from decorative 3D.

### Interactive anvil parts (hero and finale)

Hovering a part highlights its particles (+40% brightness, others dim to 60%), with a mono callout and a leader line:

- Face → "Editor: tabs, groups, folding, LSP"
- Horn → "Terminal: its own VT on ConPTY"
- Hardy hole → "Build: pyxforge.toml, child processes"
- Ingot → "Your project"
- Hammer → "Debugger: QEMU + GDB stub"

Clicking scrolls to that chapter. Parts are identified by a per-point `partId` attribute set when sampling the mesh, and picking is a cheap ray test against five bounding boxes, not per-point.

### Camera and controls

- **Scroll** drives chapter progress: the morph plus a dolly between authored camera keyframes, smoothed with a spring (lerp 0.08 per frame).
- **Drag** adds an orbit offset on top: free horizontal (full 360°), vertical clamped to ±35°, inertia with 0.92 decay, and an ease back to the authored angle after 2.5 s idle.
- **Wheel** always scrolls the page and never zooms.
- **Touch:** `touch-action: pan-y` on the canvas, so vertical swipes scroll and horizontal swipes orbit.
- **Keyboard:** the canvas is focusable. The arrow keys orbit, and Tab moves through the anvil parts with visible callouts.
- **Cursor:** `grab` and `grabbing` only over the object's screen bounds, never over empty canvas.

### Lighting and shading

Use per-point Lambert shading from sampled normals. Key light upper left (warm white), forge rim light from behind (#FF6A00 at 30%), cool fill from below (10%). Add a soft contact shadow quad under the anvil. Hot points use additive blending and drive a small bloom pass on hot pixels only (luminance threshold 0.8, at quarter resolution), never on the whole frame. The dark scene must not look misty.

### Renderer specification (Three.js)

- One `THREE.Points` with a custom `ShaderMaterial`. Each target is stored as a float DataTexture (positions plus normal, temperature and partId). The vertex shader reads target A and target B by point index and mixes them with eased progress plus curl-noise displacement that peaks mid-transition. No CPU work per frame.
- Points: 80–120k on desktop, 30k on mobile or low-tier. Size 1.5–3 px × DPR with perspective attenuation, round with a 1 px smoothstep edge.
- DPR `min(devicePixelRatio, 2)`. Canvas sized from its CSS box on ResizeObserver.
- Point pairing between targets sorted along a Hilbert curve, so points travel short paths.
- Render on demand: stop the loop when the canvas is off-screen (IntersectionObserver), the tab is hidden, or nothing is moving.
- Tiering: measure the frame time over the first 60 frames. If p90 exceeds 12 ms, halve the point count once. Never lower the resolution instead.
- Budget: under 4 ms GPU per frame at 1080p on integrated graphics. The GLB anvil is at most 5k triangles and under 150 KB (it's only a sampling source). Targets are baked at build time to a binary file under 2 MB, gzip.
- Reduced motion: no scroll scrubbing. Each chapter shows its final state, cross-faded in 200 ms. Orbit still works.
- No WebGL: a 2× PNG still of each state, using the same layout.

### Terminal gravity

Keep it as is, physically. Once the card has settled, apply the resting-zone behaviour from Issue #32. The screen-break shards reuse the same physics, so the two features feel like one world.

## Typography and button redesign

### Type system: three families, one restricted accent

| Role | Recommended (free) | Paid alternative | Rule |
| --- | --- | --- | --- |
| Display | Archivo, variable, width 125, weight 750–850 | Neue Haas Unica Extended / Söhne Breit | Hero, chapter titles and the final call to action only. Never body text |
| Text and UI | IBM Plex Sans | Söhne | Body, nav, buttons, cards, captions |
| Mono | IBM Plex Mono | Berkeley Mono | Code, commands, labels, values, file names |
| Pixel accent | Departure Mono | — | Only addresses and chapter numbers (0x7C00, 03). At most two uses per screen |

Why this set: Plex is the typeface of the technical-reference manual (the IBM lineage fits a tool about BIOS and real mode) and has true italics and a matching mono. Archivo's width axis gives you one expressive display face that pairs with Plex without fighting it. Remove the geometric hero face, the separate wide grotesk and the condensed logo face. The logo should be redrawn in Archivo Expanded or kept as a custom wordmark.

Check the licence of each before use. Archivo (OFL), IBM Plex (OFL) and Departure Mono (OFL) are open-licensed, but confirm the current terms on their repositories.

### Scale (1920 desktop; scale display sizes with clamp() below that)

| Token | Size / line-height | Family, weight | Tracking | Case |
| --- | --- | --- | --- | --- |
| hero | 168 / 0.88 | Archivo 125 wdth, 850 | −0.02em | Upper |
| chapter | 88 / 1.0 | Archivo 125 wdth, 750 | −0.01em | Sentence |
| h3 | 32 / 1.15 | Plex Sans 600 | −0.005em | Sentence |
| lead | 24 / 1.45 | Plex Sans 400 | 0 | Sentence |
| body | 18 / 1.6 | Plex Sans 400 | 0 | Sentence |
| caption | 15 / 1.5 | Plex Sans 400, ash | 0 | Sentence |
| label | 13 / 1.0 | Plex Mono 500 | +0.08em | Upper |
| code | 15 / 1.55 | Plex Mono 400 | 0 | As written |

Rules: maximum line length 62 characters for body text, chapter titles at most three lines, a single family per headline (two-tone headings use colour only), and no body copy revealed word by word.

### The pixel resolve (the one signature type effect)

When a chapter title enters, its glyphs start as a coarse pixel version (the text drawn into a 1/8-resolution canvas and scaled up with nearest-neighbour) and resolve to vector in 360 ms with stepped easing (6 steps). It's one canvas overlay per heading, removed afterwards, and the real HTML text is in the DOM from the start for accessibility. This replaces the one-off pixel commas and gives the low-level-to-high-level idea a consistent form.

### Buttons

Use one component in three variants and two sizes, with hard edges and a mechanical response.

| Variant | Fill / border | Text | Use |
| --- | --- | --- | --- |
| Primary | Crimson #D7263D, no border | Bone, Plex Sans 600 | Download (one per screen at most) |
| Secondary | Transparent, 1 px bone at 35% | Bone | View on GitHub, Read the docs |
| Command | Soot #15130F, 1 px rule | Mono command + copy icon | Copyable install line |

- **Sizes:** 56 px tall (hero and final call to action) and 44 px (nav and inline). Horizontal padding 24 / 18 px. Radius 2 px.
- **Anatomy (primary):** `↓ Download for Windows` + a 1 px divider at 30% bone + `30 MB` in Plex Mono at 80% opacity, all one hit area. Under it, one caption line in mono: `v3.0.0-rc.2 · x64 · SHA-256 f8207b… ↗`.
- **Hover (120 ms):** fill lightens 6%, and a 2 px bone rule grows along the bottom edge from left to right. No glow, shadow or scale change.
- **Pressed:** `translateY(1px)` and fill darkens 8%. It should feel like a key.
- **Focus:** 2 px amber outline, 2 px offset. Always visible with the keyboard.
- **Loading:** the label becomes `Downloading…`, and the size segment shows a stepped 8-cell mono progress bar (■■■□□□□□).
- **Command button:** clicking copies. The icon swaps to a check and the label to `Copied` for 1.6 s, with an `aria-live` announcement.
- **Links:** text links underline with a 1 px rule at 40% that goes to 100% on hover. The current all-caps mono links ("THE FULL DIGEST, AND A CHECKER") become sentence-case mono.

## Section-by-section redesign plan

The home page goes from 9 chapters to 7 beats. Every removed block moves to an existing subpage rather than being deleted.

| # | Section | Layout | 3D state | Content changes |
| --- | --- | --- | --- | --- |
| 0 | Nav (sticky, 64 px) | Logo left, 4 links centre, GitHub + Download button right | — | Merge Install into Download, move About to the footer, chapter rail on the left edge |
| 1 | Hero | Text cols 1–5, canvas cols 6–12, all in the first 900 px | Cold anvil, glowing ingot, orbit + part hover | Beta tag, "EDIT, BUILD, BOOT, DEBUG.", one-line tagline, primary + command buttons |
| 2 | Edit | Text left, canvas right; HTML editor mock below the text, 2× sharp | Ingot unfolds into boot.asm | Keep the copy. Body appears whole |
| 3 | Build | Full-bleed: the byte strip spans the width, text above it | Hammer strike, sparks, 64×8 strip | Keep the caption as "FIG. 03". Terminal output (replayed build) beside the strip |
| 4 | Boot | Object centred, text below in two columns | Strip cools onto the platter | QEMU window mock (serial output) as a captioned figure |
| 5 | Debug | Split: registers panel left, memory grid right | Grid from 0x7C00, IP cell, step button | The breakpoint fracture fires here (first visit) |
| 6 | The whole thing | Full-width 2× screenshot of PyxForge with 4 callouts | Canvas hidden | New. Replaces the sliding screenshot and the card strip. The four proof cards sit below in a static row |
| 7 | Get it | Centred: headline, primary button, command, "Other platforms →" | Anvil + finished bar, closer | Channel table moves to Releases, LIMITS moves to Download as "Known limitations" |
| — | Footer | 4 columns: wordmark + tagline, Product, Learn, Project (GitHub, licence, changelog). Small static anvil render on the right | Static image, no live canvas | No 3D behind text. Copyright on its own line |

CLI chapter (07 today): keep the interactive terminal. It moves into beat 3 (Build), beside the byte strip, so the terminal you type in is the build that makes the strip. The terminal-gravity card falls from this terminal.

### Subpages

- **Download:** the primary button for the detected OS, a platform table, checksums with a copy button, and "Known limitations" (from today's LIMITS chapter). One heading family.
- **Install:** merged into Download as a tab ("Scripted install"). The commands use the real origin (Issue #38).
- **Releases:** keep the compare tool, which is good. Fix the clipped To selector and move the channel table here.
- **Docs:** keep the left rail. Set body at 18 px Plex Sans, code in Plex Mono, and add a copy button on every code block.
- **Architecture:** gets "Inside the binary" from the home page. The interactive package explorer is a strong piece. Fix its contrast and make the selected state crimson outline rather than a crimson fill.
- **About:** replace the flat 2D anvil with the same anvil rendered once (a still from the 3D), and use a single-family title ("A forge, not a platform.").

## Prioritisation

The 42 findings break down as 7 P0, 20 P1, 11 P2 and 4 P3. Do all of P0 before any redesign work, because several of them (overflow, drag selection, localhost URLs) would survive a redesign if left alone.

### P0 – Critical (looks broken or unfinished)

- \#01 Content overflows the right edge on every screen
- \#07 Five typefaces with no system
- \#15 Particles are large flat squares, so shapes look like noise
- \#21 The 3D object is never fully on screen
- \#23 Dragging selects the page in crimson and doesn't rotate anything
- \#26 The hero has no download or install action
- \#38 Install commands point to localhost

### P1 – High (major visual and interaction problems)

- \#02 Text column left, object jammed right, empty middle
- \#03 Long stretches of dead black screen in pinned chapters
- \#04 Four visual languages, three different anvils
- \#08 Two display faces inside one headline
- \#09 The hero headline is the weakest type on the page and its tagline is below the fold
- \#16 The canvas renders soft and under-resolved
- \#17 The anvil geometry is wrong
- \#18 The hammer is planted like a sword in a stone
- \#19 Hot metal reads as blood or paint
- \#20 Morph targets are illegible (flames, clouds, static)
- \#22 No lighting, shadow or ground
- \#24 3D bleeds behind the footer text
- \#27 Flat nav, no call to action, clipped GitHub link
- \#28 The active-nav diamond shifts the layout
- \#30 Generic download button with a confusing split
- \#32 The terminal-gravity card covers copy once it rests
- \#33 The feature-card strip scrolls sideways under a sliding screenshot
- \#36 Section 06 headline overrun by its cards
- \#39 The "Get it" chapter is crammed and clipped
- \#41 The real product is never shown clearly
- Screen-break and theme change missing (see its section)

### P2 – Medium (refinements to visual quality)

- \#06 Three reds, no single meaning for the accent
- \#10 One-off pixel commas read as glitches
- \#11 Boxed letter-spaced chips are hard to read
- \#13 Body copy dims while being read
- \#14 Captions too low-contrast
- \#25 Morphs scatter instead of travelling
- \#34 Tearing on fast scroll, ghosting between pages
- \#35 Five unrelated motion languages
- \#37 Feature cards 60% empty, a third numbering system
- \#40 The home page repeats every subpage
- \#42 Nine chapters share one template

### P3 – Polish

- \#05 Faint grid background on subpages only
- \#12 Tight leading on four-line extended headings
- \#29 The nav hover roll stalls half-way
- \#31 Redundant, glitchy section counter

### Top 10 changes by visual impact

1. **Fix the horizontal overflow** (#01). Every screen immediately looks finished. It's likely a one-line cause.
2. **Rebuild the particle rendering**: fine round points, 3–5× the density, per-point shading, correct DPR (#15, #16, #22). This one change solves the "blurry, unfinished 3D" problem.
3. **Frame the object fully inside a real grid** (#21, #02). The 3D becomes the hero instead of a cropped blob.
4. **Cut to three type families with one scale** (#07, #08, #09). This is what stops the site reading as AI-generated.
5. **Re-model the anvil and replace the hammer and blood with a glowing workpiece** (#17, #18, #19).
6. **Add hero calls to action and rebuild the button component** (#26, #30).
7. **Stop drag selection and make drag-to-orbit real** (#23).
8. **Replace the morph targets with the cold → hot → cast → cool story** (#20, #25).
9. **Restore the screen-break as the breakpoint fracture with three themes** (screen-break section).
10. **Rebuild the nav**: four links, GitHub, Download button, no layout shift (#27, #28).

Suggested order of work: P0 items in one pass. Then the type system and colour tokens (they touch every component). Then the 3D renderer rebuild with the new anvil. Then the narrative restructure and subpages. Then the screen-break and polish.
