# Audit findings, checked against the code

This checks `docs/website-audit.md`, which was written from a screen recording, against the code on
branch `website/audit-fixes`. The branch starts at `323e6ef`, the same as `main`.

**Verdicts**

- **CONFIRMED**: the problem is in the code, and the audit's cause is right.
- **CONFIRMED (cause differs)**: the problem is real, but the cause is not the one the audit gives.
- **WRONG**: the claim or its cause is not true of the code. The real cause is given.
- **CAN'T REPRODUCE**: it does not happen with the current code at any tested size.

**How it was checked**

- Code was read with grep and by reading the files.
- The built site (`dist/`, served locally) was measured at 1920×1080, 1536×864 (Windows 125%),
  1280×720 (Windows 150%), 1440×900 and 390×844.
- At 1920, 1536 and 1280 the home page was also measured with the browser's default font size at
  125% and 150%.
- Every page was checked for elements wider than the viewport: home, About, Releases, Install,
  Download, Docs, Architecture and Features.

## Read this first: the recording is not of the current build

Several things in the recording only existed in intermediate builds. Those builds were served
while the last session was still tuning the page, before `323e6ef` was committed:

| What the audit saw | Head `323e6ef` |
| --- | --- |
| Code text larger than its chapter, "bkits 18", overlapping the heading | Text shape scaled to 3.6 units and inside its frame |
| Platter and memory grid cropped at the right edge | Scaled to 0.6; fully in frame at 1920, 1440 and 1280 |
| Go cards about 550×600 px, tall | Cards 27 rem tall |
| No button in the hero; the tagline below the fold at 1920 | Primary and secondary buttons end at y = 882 of 1080 at 1920, and at y = 662 of 720 at 1280 |
| Headlines and controls cut off at the right edge | No element wider than the viewport on any page, at any tested size or font setting |

The visual and system findings still apply: type, points, lighting, targets, nav, buttons,
Terminal Gravity and structure. The layout-breakage findings (#01, and part of #21, #26, #36 and
#39) do not reproduce. A recording of `323e6ef` would settle them. If the clipping happens on your
machine with this build, tell me the Windows display scale, the Chrome zoom and the window size.

## Results by issue

| # | Issue | Files | Verdict | What the code shows |
| --- | --- | --- | --- | --- |
| 01 | Content overflows the right edge | all pages | CAN'T REPRODUCE | `scrollWidth` equals `clientWidth` on all 8 pages at 1920, 1536, 1280, 1440 and 390, and at 125% and 150% default font size. Nothing uses `100vw` widths. The Go track and loose panels are clipped or fixed. Most likely the recording was cropped or was of an intermediate build. |
| 02 | Narrow text left, object jammed right | `pages/index.astro` (`.pin-in`), `forge/particles.ts` (`FRAME.x`) | CONFIRMED (cause differs) | Text sits in a 36 rem column. The object is offset by a fixed share of the view width (`x: 0.2–0.22`), so the middle of the screen is empty. There is no 12-column grid and no canvas region; the canvas is full-screen. Not cropped at head. |
| 03 | Dead black screen in pinned chapters | `index.astro` (`.pin` 165vh, `.pin-in` centred, `.work` padding-bottom 22vh) | CONFIRMED | Each pin is 165vh with its copy centred in a 100svh sticky box, so the heading enters from the bottom with about half a screen of black above it. The particle morph runs in that gap but is dimmed while a panel is in view. |
| 04 | Several anvils, several visual languages | `components/Mark.astro`, `pages/about.astro`, `public/models/workbench.glb`, `styles/global.css` (`.sheet`) | CONFIRMED | Logo glyph, flat About anvil (Mark at size) and the GLB point cloud are three separate drawings. Subpages use the `.sheet` grid; home does not. |
| 05 | Grid paper on subpages only | `global.css` `.sheet::before` | CONFIRMED | Lines at 7% and 2.8%, masked to fade out by mid-page. Used by 404, About, Architecture, Docs, Features, Install and Releases. |
| 06 | Three reds | `global.css` tokens; `particles.ts` `C.heat` | CONFIRMED | `--crimson-text #f4707a` (the hero's "DEBUG."), `--crimson-fill #c4202d` (buttons and `::selection`), `--crimson #e2333f` (rules, and the 3D "heat"). Terminal errors also use crimson. |
| 07 | Five typefaces | `global.css` @font-face and roles; `Logo.astro` | CONFIRMED | VG5000 (display), Sporting Grotesque (headings), Instrument Sans (body), Departure Mono (labels and code), plus Le Murmure (wordmark outlines). **Conflict:** see "Decisions needed". |
| 08 | Two display faces in one headline | `global.css` `.h1 .plate` | CONFIRMED | Subpage titles put the first clause in VG5000 and the rest in Sporting Grotesque, by design. |
| 09 | Hero type weakest; tagline below the fold | `index.astro` `.hero-h` | CONFIRMED (weight) / WRONG (fold) | VG5000 has one weight (Regular), so the hero is lighter than the Sporting Bold chapter titles. At head the tagline and both buttons are above the fold at 1920 (CTA ends at y = 882) and at 1280 (y = 662). |
| 10 | Pixel commas look like glitches | font `VG5000.woff2` | CONFIRMED (cause differs) | They are not one-off code. VG5000's own comma and period are drawn as pixels, so they appear wherever the face is used. |
| 11 | Boxed letter chips hard to read | `scripts/fx.ts` `flap()`; `global.css` `.board` | CONFIRMED | Every character, letters included, gets its own bordered tile. |
| 12 | Tight leading on extended headings | `global.css` `.h1` | CONFIRMED | `line-height: 1`, tracking −0.005em. The audit estimated 0.95. |
| 13 | Body copy dims while being read | `fx.ts` word reveal; `global.css` `.words-on .wd` | CONFIRMED | Scroll-driven, with unlit words at opacity 0.2. Pinned ledes follow their pin's progress. |
| 14 | Captions too low contrast | `global.css` `.meta` (`--outline #979187`, 13 px) | CONFIRMED (cause differs) | Contrast is about 6.1:1 on `--ink-2` and passes AA. The real problems are the 13 px size, and the copy being covered by a resting Terminal Gravity panel (#32). |
| 15 | Large flat square points | `particles.ts` shader and `N` | CONFIRMED (cause differs) | Opaque squares, no smooth edge, no shading, 26k points. Size attenuation does exist (`/ -mv.z`), contrary to the audit. Each point is about 4–6 CSS px. |
| 16 | Canvas soft or under-resolved | `particles.ts` `setPixelRatio` | WRONG | The pixel ratio is `min(devicePixelRatio, 2)` (full tier) or 1.5 (lite), and the buffer follows the window. The softness comes from `antialias: false` and from the big squares in #15. |
| 17 | Anvil geometry wrong | `public/models/workbench.glb` | CONFIRMED | The point cloud is sampled from the existing Blender model (anvil, plus a hammer at 20% of the points). The model is simple: thin horn, no waist detail, no hardy or pritchel holes. |
| 18 | Hammer planted like a sword | `particles.ts` anvil sampling | CONFIRMED (cause differs) | The old scene posed the hammer with a pivot (`hammerPivot.position/rotation`, in `94ee5a0` `scene.ts`). The particle sampler uses the model's raw pose, so the hammer stands upright. The "red pool" is the leftover points made into a hot billet on the face. |
| 19 | Hot metal reads as blood | `particles.ts` `C.heat`, opaque material | CONFIRMED | Flat crimson, opaque, with no temperature ramp and no emission. |
| 20 | Morph targets illegible | `particles.ts` shapes | CONFIRMED | The "flames" are the billet (64 columns, heights by byte weight). The "clouds" are the 51 Go packages. The "static" is `dust` (Limits). |
| 21 | Object never fully on screen | `particles.ts` `FRAME`, `resize()` | CONFIRMED (cause differs) | At head nothing is cropped at 1920, 1440, 1280 or 390, but the framing is hand-tuned constants, not fitted to each shape's bounds. That fragility is what cropped the intermediate builds. |
| 22 | No lighting, shadow or ground | `particles.ts` | CONFIRMED | No normals, no lights, no contact shadow. |
| 23 | Drag selects text; no rotation seen | `particles.ts` pointer handlers; `global.css` `::selection` | CONFIRMED | `pointerdown` on the canvas never calls `preventDefault()`, nothing sets `user-select: none`, and `::selection` is crimson. Rotation only works when the press lands on bare canvas. Text, cards and panels take the pointer, so dragging over them selects text, as at 0:30–0:35 over the Go cards. |
| 24 | 3D bleeds behind the footer | `index.astro` `.gone`; `Base.astro` `main` z-index 1, sticky footer | CONFIRMED (cause differs) | The fixed canvas sits inside `main`'s stacking context, above the revealed footer. It only hides once `main`'s bottom passes 92% of the viewport, and then fades over 0.9 s, so the footer text sits on the anvil during that fade. |
| 25 | Morphs scatter instead of travel | `particles.ts` vertex shader | CONFIRMED | Points are paired by index, not position, and `dir * mid * uScatter * (0.4 + seed)` throws them outward mid-flight. |
| 26 | Hero has no action | `index.astro` `.hero .cta` | WRONG at head | Download (with size) and "What it does" are in the first viewport. No copyable install command in the hero (true). |
| 27 | Seven flat nav links, no CTA, GitHub clipped | `layouts/Base.astro` `NAV` | CONFIRMED (7 links) / WRONG (rest) | There is a Download button in the header. There is no GitHub link in the nav: "09/09 GI" is the chapter counter "09/09 GET IT", and it is not clipped at head. |
| 28 | Active indicator shifts the nav | `Base.astro` `.nav a[aria-current]::before` | CONFIRMED (cause differs) | The diamond is a flex item inside a link with `gap: 8px`, so the active link grows by 13 px. The weight does not change (only the colour). |
| 29 | Text roll freezes half-way | `fx.ts` roll; `global.css` `.roll` | CAN'T REPRODUCE | A 0.38 s transform on both copies, with no stall path in the code. Most likely a frame caught mid-transition. |
| 30 | Download button split, no states | `global.css` `.btn`, `.btn-primary`, `.seg` | CONFIRMED (split) / WRONG (states) | Hover, active (1 px press) and `:focus-visible` (amber outline) exist in CSS. The size segment is a separate box with a different font. |
| 31 | Counter redundant and glitchy | `Base.astro` `[data-counter]`; `index.astro` flap call | CONFIRMED (cause differs) | The "partials" are the split-flap cycling random glyphs (by design). The progress hairline duplicates the counter. "--/--" is not in the code: the glyph set has no `-`. |
| 32 | Gravity panel covers copy | `scripts/gravity.ts` | CONFIRMED | A resting panel stays at the foot of the viewport (z 35) indefinitely. There is no dock or resting zone. |
| 33 | Card strip scrolls under a screenshot; not-allowed cursor | `index.astro` `[data-hz]` | CONFIRMED (cause differs) | The scrubbed horizontal track is real. The not-allowed cursor is Chrome's native image drag on the `<img>` (it is draggable by default); no CSS sets it. The "pixel-dissolve" image entry is not in the code (CAN'T REPRODUCE). |
| 34 | Tearing on fast scroll; ghosting between pages | `components/GoBinary.astro`; `global.css` `@view-transition` | CONFIRMED (ghosting) / CAN'T REPRODUCE (slices) | Page transitions overlap: old page 0.18 s out and new page 0.32 s in, both starting at once. There is no slice-glitch effect. The nearest is GoBinary's scroll-driven `clip-path` reveal of its bar; offset slices are most likely capture tearing. |
| 35 | Unrelated motion languages | `fx.ts`, `gravity.ts`, `particles.ts`, `global.css` | CONFIRMED | Easings and durations are per effect. There are no motion tokens beyond `--ease` and `--ease-io`. |
| 36 | Go headline overrun by cards | `index.astro` `.hz-track` | CAN'T REPRODUCE | The intro and the cards are siblings in one flex row with a gap, so they cannot overlap. |
| 37 | Cards 60% empty | `index.astro` `.hz-card` | CONFIRMED | `justify-content: space-between` pushes the title and body down. The "01 / 04" index is a third numbering system. |
| 38 | Install commands point to localhost | `components/Cmd.astro` | WRONG | The HTML ships the GitHub raw URL as the fallback. The page script replaces it with `location.origin`, and the recording was served from `localhost:8787`, so that is what showed. In production it shows the real origin. `PUBLIC_SITE_URL` already exists (unset on purpose; no hostname is decided). **Conflict:** see "Decisions needed". |
| 39 | "Get it" crammed into the right column | `index.astro` `.get-grid` | CONFIRMED (layout) / CAN'T REPRODUCE (clipping) | The table, install tabs and button stack in column 2 while the anvil takes the left. Nothing is clipped at head. |
| 40 | Home repeats subpages | `index.astro` | CONFIRMED | The home page has the channel table, install tabs, GoBinary and Limits. |
| 41 | Product never shown clearly | `index.astro` `.hz-shot` | CONFIRMED | The screenshot appears only as the last slide of the moving track. |
| 42 | One template for every chapter | `index.astro` | CONFIRMED | The same board, heading, lede, panel pattern repeats from 02 to 07. |

## Screen-break effect

**Verdict: none of the five suspected causes. The effect was removed in `323e6ef`.**

**What it was** (`94ee5a0`, `src/scripts/bench/eggs.ts`):
- **Trigger.** Pressing `B`, or carrying the 3D hammer and letting go, dispatched
  `bench:hammer-drop`. A first hit cracked the glass and a second shattered it into falling shards.
- **Effect.** The page switched to an amber phosphor "other dimension"
  (`html[data-dim=phosphor]`), stored in `localStorage['pyx-dim']`. Reduced motion skipped the
  shatter and only switched.
- **Unfinished follow-up.** `stash@{0}` ("wip: themes and hammer (round 4)") holds a theme system
  built from PyxForge's own house themes: `src/lib/themes.ts`, `ThemePicker.astro`,
  `ThemePreview.astro`, `scripts/theme.ts` and `sound.ts`. In it, the hammer strike was a
  transition into the next theme. This was never committed.

**What `323e6ef` removed:**
- `eggs.ts`, `scene.ts`, the hammer, the `B` key and the shatter CSS.
- The phosphor dimension. Only the Terminal Gravity part of `eggs.ts` moved to `gravity.ts`.

**The five suspected causes:**

| # | Suspected cause | Verdict |
| --- | --- | --- |
| 1 | Reduced motion | WRONG. In the old version reduced motion only skipped the animation, and nothing exists to gate now. |
| 2 | Removed trigger selector | CONFIRMED in spirit. The whole module and its trigger are gone, not only a selector. |
| 3 | "Seen once" flag | WRONG. `pyx-dim` remembered the dimension; it never blocked the effect. |
| 4 | Scroll threshold | WRONG. There was never a scroll trigger. |
| 5 | z-index or renamed variables | WRONG. Nothing is rendered. |

**What the recording showed instead:**
- The "static" at chapter 08 is the `dust` shape.
- The slices at 0:54 are not a break effect (#34).

**Restoring it.** Git history and the stash have the shard physics (shared with Terminal Gravity)
and a real theme set. See the theme conflict under "Decisions needed".

## Decisions (agreed 15 Dec 2026)

1. **Type: option (b).**
   - Sporting Grotesque for display and headings.
   - Instrument Sans for text.
   - Departure Mono for labels, addresses and chapter numbers.
   - Le Murmure only as the outlined logo. VG5000 is dropped.
   - Departure Mono is to be tested on the 47-line `boot.asm` block at body size. If it is tiring
     to read, a plain mono for code blocks only goes back for review before any change.
2. **Build check: yes, narrow.** The build fails only when a link (`href`/`src`) or an
   install-command address (`[data-origin]`) points to `localhost` or `127.0.0.1`.
3. **Screen-break: restore from `stash@{0}` with the real PyxForge themes.**
   - Triggers: the debug breakpoint, plus the original ones (the `B` key, a thrown hammer).
   - Reduced motion: a crossfade, no shards.
4. **Content corrections accepted.** "1.4 s warm start". The hero keeps the
   download, read, run form of the install command.
5. **#01: skipped.** Every screenshot pass includes the overflow check.
6. **#21, #26, #36 and #39** are re-screenshotted on the current build, and only what still shows
   is fixed.

## Decisions needed before Step 2 (as first raised)

These are places where the audit conflicts with the code, with your earlier decisions or with
product facts.

1. **#07 type system.** The audit recommends Archivo (display) and IBM Plex Sans and Mono.
   - The site used Archivo until this month and dropped it at your request. The current five faces
     come from boards you picked.
   - Cutting to three families means choosing:
     - (a) the audit's Archivo and Plex, or
     - (b) keep the current faces, reduced to three: Sporting Grotesque for display and headings,
       Instrument Sans for text, Departure Mono for mono. VG5000 is dropped. Le Murmure stays only
       as the outlined wordmark, a logo rather than a typeface.
   - I won't pick this for you.
2. **#38 localhost build check.**
   - The bug isn't real (above). A check that fails on any `localhost` in `dist/` would fail on
     legitimate content: the Debugger's `gdb -ex "target remote localhost:1234"`, and Cmd's own
     origin regex.
   - I can add a narrower check: fail if a `[data-origin]` fallback or any `href`/`src` in `dist/`
     points to `localhost` or `127.0.0.1`.
   - The audit's `PUBLIC_SITE_URL` approach is already in place and stays unset until you choose a
     domain.
3. **Screen-break themes.** The audit proposes "BIOS" (VGA blue) and "Blueprint" themes. Neither
   is a PyxForge theme.
   - Your earlier rule is that the site wears PyxForge's real themes: Smoked Kraft, Ink & Paper,
     Verdigris Forge, Monochrome, and so on.
   - I suggest the stash's real theme set, triggered by the debug breakpoint as the audit
     describes.
4. **#37 proof numbers.** The audit suggests "1.4 s cold start". The project measures a **warm**
   start of about 1.4 s, so the card must say warm start.
5. **#26 hero command.** The audit wants `irm …/install.ps1 | iex` in the hero. The site's
   commands deliberately download the script first and run it separately ("download, read,
   run"). I'd keep that two-step form, or use the one-line `scriptblock` form the Install tabs
   already offer, rather than introduce `| iex`.
6. **#01 overflow.** It doesn't reproduce. I'd skip a "fix" for it, add an overflow assertion to the
   screenshot checks, and ask you for a recording of `323e6ef` if you still see clipping.

## Step 2: P0 status

| # | Status | Commit |
| --- | --- | --- |
| 01 | Skipped (doesn't reproduce). Every screenshot pass runs the overflow check: all 8 pages report `scrollWidth == clientWidth` at 1920, 1440 and 390 after the P0 work. | none |
| 23 | Fixed. A press counts only on the object (its projected bounding sphere), calls `preventDefault`, captures the pointer, and turns off selection page-wide while dragging. The grab cursor shows over the object only. Orbit: free horizontally, tilt clamped to ±35°, 0.92 inertia, eases home 2.5 s after the last turn. Checked with real mouse input: dragging across the headline selects nothing. | `e6cb710` |
| 26 | Fixed (what still applied). The hero already had the download button; it now also has the PowerShell command in the download, read, run form. The headline is capped by viewport height, so everything fits the first screen at 1280×720 (ends at 693 px) and 1920×1080 (ends at 923 px). | `853b004` |
| 38 | Build check added: `scripts/check-dist.mjs` runs in `npm run build`. Tested: it passes on the real build and fails on a planted localhost `href` and a planted install-command address. | `4de61ba` |
| 21 | No change needed. Nothing is cropped at 1920, 1440, 1280 or 390 on the current build, before or after #15. | none |
| 15 | Fixed. 80k/30k round points of about 2.4 CSS px, normals per shape, key and fill light, back faces in shadow, a faint rim at the silhouette. Renders on demand. GPU time at 1920×1080: p50 0.08 ms, p90 0.3 ms, on an RTX 5070 laptop GPU. **Not verified on integrated graphics**, which needs a test on such a machine. Zero draws at rest. | `0866d22` |
| 07 | Fixed. Three families (Sporting Grotesque, Instrument Sans, Departure Mono); VG5000 removed; Le Murmure only in the wordmark. The hero's commas are raised slightly so Sporting's deep commas don't touch the next line. The phone hero's anvil was moved clear of the wider headline. | `c6ec0ce`, follow-up commit |

Partly reproduced issues, re-checked on the current build:

- **#36:** does not occur.
- **#39:** layout as described; not clipped. That is P1 work.
- **#21:** nothing cropped.
- **#26:** fixed above.

### GPU time on integrated graphics (15 Dec 2026)

**Setup**
- Chrome was set to "Power saving" in Windows graphics settings and the test browser restarted.
- WebGL reported `ANGLE (Intel, Intel(R) Graphics (0x00007D67) Direct3D11)`.
- 1920×1080, DPR 1, full tier (80,000 points).
- A `TIME_ELAPSED` query timed the points draw on every frame.

**Results**

| Run | Frames | p50 | p90 | p99 | max |
| --- | --- | --- | --- | --- | --- |
| Hero, pointer moving (repulsion and drift) | 953 | 0.48 ms | 0.55 ms | 1.03 ms | 1.67 ms |
| Scrolling through the morphs | 847 | 0.51 ms | **0.78 ms** | 2.08 ms | 3.22 ms |

**Result:** p90 is 0.78 ms, under the 4 ms budget, so the audit's tiering (halve the points
once) is not applied.

- The query covers the points draw, the only draw call of the scene; it excludes the clear and the
  browser's compositing.
- The Power saving setting was removed afterwards.

### Departure Mono on code at body size

The 47-line `boot.asm` was set in Departure Mono at 17 px with 1.55 line height. Screenshot:
`departure-mono-boot-asm-17px.png`, next to the repository.

- **Instructions:** short lines (`mov ds, ax`, `int 0x10`) read well.
- **Comments:** the long English lines (lines 1–3, 26 and the trailing comments) are tiring.
  Departure is drawn on an 11 px grid, so at 17 px its pixel stems render unevenly, and its
  lowercase is small and dense.
- **Proposal, not applied:** JetBrains Mono (OFL) for code blocks only. It is the face PyxForge's
  own editor ships (`internal/ui/theme/fonts`), so the site's code would look like the product's.
  Departure Mono stays for labels, addresses and chapter numbers.

## Step 3, first part: code font and P1 up to the screen-break

| Item | Status | Commit |
| --- | --- | --- |
| Code font | JetBrains Mono, self-hosted (woff2, Latin, 400 and 700), for code, inline code, the editor, the terminals and the serial output. Departure Mono stays for labels, keys, addresses, chapter numbers and the CRT screen. | `e11f574` |
| GPU check | Intel integrated GPU, 1920×1080, 80k points: p90 0.78 ms. No tiering needed. | `22afd69` |
| #18 | The hammer lies across the anvil's face (the pose the 3D bench used); the red pool is now a workpiece bar. | `dcb4611` |
| #19 | Per-point heat on a blackbody ramp, with a slow shimmer. Hot metal glows and is not lit; the signature stays amber. | `f388de5` |
| #22 | Left after #15: the workpiece lights the anvil around it, and a contact shadow sits under the feet. Both fade with the anvil. | `bd78bfd` |
| #24 | The 3D is clipped exactly at the page's lower edge, so nothing is drawn behind the revealed footer. | `5836de9` |
| #28 | The nav diamond is out of the flow. Link edges are identical on Home, Releases and About. | `349f5fc` |
| #32 | Resting zone. A settled panel folds into a 280 px tab stacked at the bottom right; click or tap to unfold or fold it, double-click or Tidy to send it home. The physics is unchanged. | `89719ab` |
| #34 | Page fades no longer overlap: the old page goes in 120 ms, then the new one comes in over 180 ms. | `cc20c0f` |
| Screen-break | Restored from `stash@{0}` with PyxForge's four house themes (values checked against `internal/ui/theme`). The cycle is Forge (the site's own palette), then the four themes. Triggers: the debug breakpoint (once per visit, from "0x7C00"), the B key, and the hammer carried off the anvil and thrown. A note names the new theme and offers Undo. Reduced motion: cross-fade, no shards. | `7b68be4` |

**Checked after these steps**
- Overflow at 1920, 1440 and 390 on all 8 pages: none.
- 47 tests pass, `astro check` is clean, and the localhost build check passes.

**Stopped here for review.** The next items are #20 and #25 (the morph targets, with
screenshots of each state before committing), then #39, #41 and #33.

## Step 3, second part: morph targets, then #33, #41, #39

| # | Status | Commit |
| --- | --- | --- |
| 20, 25 | New targets: the anvil with its workpiece; boot.asm's 47 lines; boot.bin's 512 bytes as a 64 by 8 strip; the platter; memory tiles with a crimson IP cell; one cube; the command; the cube's outline; the cooled anvil. Points are paired along one Morton curve, flow mid-flight, and follow the scroll through a spring. The opening now runs on the clock and is skipped once the visitor is past the hero. Reviewed in screenshots before committing. | `d288ce9` |
| 33 | The Go chapter is a pinned title beside the cube, then a static row of four cards, each ending in one fact in mono. The horizontal track is gone. | `b9d242f` |
| 41 | A "whole window" section after Debug: the real snapshot, full width, on its own ground, with four numbered parts and a key that outlines each part. The snapshot is 1x (1440 × 900); a 2x capture needs PyxForge's `tools/snapshot` run in the app's repository. | `6fa2d7a` |
| 39 | Get it is one call to action: headline, the primary button with its size, one line of facts, the PowerShell command (download, read, run) and one link to the other channels and platforms. On phones the anvil sits beside the headline. | `aa6eac8`, follow-up commit |

**Checked:** no overflow on the home page at 1920, 1440 or 390; 47 tests pass; `astro check` is clean.

**Left from the audit:** #02, #03, #04, #05, #06, #08 (now one family), #09, #10 (gone with VG5000), #11, #12, #13, #14, #27, #29, #30, #31, #35, #37 (done with #33), #40 and #42. The proposed chapter rail and pixel-resolve headings are not started.

## P2

| # | Status | Commit |
| --- | --- | --- |
| 06 | Crimson marks only the primary action and the hot state (download buttons, the hero's last word in the button's crimson, the hot metal, the app's own accent in the editor mock). Prompts, numbers, labels, the progress hairline, the current-page mark, link underlines and the selection are chalk and greys; the newest release is amber. Errors use PyxForge's own error colour (`--danger`, `#d4685a` in Smoked Kraft). | `29b4da8` |
| 10 | Nothing left to do: the pixel commas went with VG5000; Sporting Grotesque's commas are vector. | — |
| 11 | Chapter labels: the number in one mono box, the name in plain uppercase mono, 13 px, 0.08em tracking. | `e0355e3` |
| 13 | Ledes appear whole: a 280 ms fade when they come into view, never tied to the scroll. | `e9c4438` |
| 14 | The captions that describe the 3D object are 15 px on 1.5 leading in `--graphite`, with a mono FIG. number. Contrast was already above 6:1 (`--outline` #979187 on #0a0908 is about 6.4:1). | `4450a63` |
| 35 | Two timings: `--snap` (120 ms) for UI, `--settle` (420 ms) for arrivals; the forge stays spring-scrubbed. The hammer, the screen-break crack, the QEMU screen, the split-flap tick and the page transition keep their own timing. The audit's pixel-resolve heading transition is not built. | `eb0010d` |
| 37 | Done with #33: four short cards, title first, one fact in mono, no index. | `b9d242f` |
| 40 | Not done: needs a decision (see below). | — |
| 42 | Not done: needs a decision (see below). | — |

**Checked:** no overflow on any of the eight pages at 1920, 1440 or 390; 47 tests pass; `astro check` is clean.

**Why #40 and #42 wait.** #40 cuts the home page to six beats (hero, edit, build, boot, debug, get it), which removes the Go, CLI and Limits chapters with their approved morph targets (cube, command, outline) and moves the CLI demo off the home page. #42 asks for sentence-case chapter titles and four different chapter layouts, which changes the type direction agreed in Step 2 and every 3D framing.

## P3

#40 and #42 were skipped on your instruction.

| # | Status | Commit |
| --- | --- | --- |
| 05 | The faint drafting grid behind subpage heads, and its drift on scroll, are removed: every page has the same flat ground. | `see log` |
| 06 (follow-up) | Selected states still drawn in crimson (release filters, the linked release, the package explorer, the palette, the architecture explorer, the docs contents, install tabs, terminal chips, list markers) move to chalk and raised ink. | `see log` |
| 12 | Chapter titles: 1.02 leading, -0.01em tracking, three lines at most at 1920, 1440 and 390. Rewritten: "One Go program, no browser." and "The CLI is the same program." | `01bc36c` |
| 29 | The roll is one transform on a block holding both copies, so it cannot stall between them; the nav uses a colour change and the underline from the left instead. | `2c1fb0c` |
| 31 | A chapter rail on the left edge of the home page (from 1400 px) replaces the header counter: a tick per chapter, the current one numbered (and named from 1720 px), each a link. The progress line stays on other pages and on narrower screens. | `see log` |

**Checked:** no overflow on any of the eight pages at 1920, 1440 or 390; 47 tests pass; `astro check` is clean.
