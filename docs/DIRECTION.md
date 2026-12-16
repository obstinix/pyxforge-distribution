# Design direction

This file records why the site looks the way it does: the references studied, what was wrong with
the previous version, and the direction the rebuild follows. Change it when the direction changes.

## 1. References

Each entry: what works, what is worth learning, how it is probably built, what it means for
PyxForge, and what must not be copied.

| # | Reference | What works | Worth learning | Likely implementation | For PyxForge | Do not copy |
|---|---|---|---|---|---|---|
| 1 | iyO (iyo.ai, SOTD Apr 2026) | A dense device becomes something you handle: a scroll-driven exploded view, hover floats a part forward and names it | Hover-to-name parts; parts separate along one axis in a fixed order | three.js, glTF simplified from CAD, one scroll value mapped to per-part offsets | The byte plate: hover any byte and it rises and is named | The Chladni particle intro, the glassmorphic shop panel |
| 2 | Oryzo by Lusion (Site of the Month Apr 2026) | One object sold properly, with weight, inertia and true Z-depth | Restraint: every frame serves the one object | Single canvas, damped spring values, camera moved through depth, not layers slid in 2D | One anvil, lit like a product, not a cloud of effects | The parody tone |
| 3 | Lusion v3 | One full-screen canvas behind the DOM; DOM still owns layout | The canvas follows DOM boxes; one easing curve for everything | Fixed WebGL2 canvas, per-frame DOM rect reads, custom scroll | Keep one fixed canvas; text stays HTML | Letter-by-letter headline reveals |
| 4 | Oxide Computer (oxide.computer, Pentagram) | Presents a rack like a manual: "Fig. 1", captions, a terminal with CLI/API/Console | Technical documentation as a visual language, committed to | Static renders plus a live terminal component | Figures carry captions that state facts; the CLI is a working terminal | Their green, their ASCII art |
| 5 | Oxide Rack Explorer (explorer.oxide.computer) | Navigate a machine from chassis to DIMM; guided tours | Free explore plus a guided path through the same model | React Three Fiber, DRACO glTF, tour state machine | Scroll is the guided tour, dragging is free explore | Its React stack (not needed here) |
| 6 | Framework laptop concept (Eric Boluwatife) | "3D as proof, not decoration": the teardown proves repairability | Each 3D stage has one short headline; phones get a simpler scene | Procedural three.js model, scroll stages | The 3D must prove a claim: the source becomes 512 real bytes | The product photography hero |
| 7 | Animorio exploded camera | Materials painted on a 2D canvas, RoomEnvironment reflections, one scroll value split into curves | Canvas textures for engraving and labels; callouts projected from 3D | GSAP ScrollTrigger scrub, `project()` for callouts | Engraved source on the workpiece is a canvas texture | Lenis smooth scrolling (hijacks scroll) |
| 8 | Teardown (teardown.co.in) | Take apart, run, break, cut open: four ways into one object | Modes, each a different question asked of the same object | Geometry in code, real dimensions | Chapters ask different questions of one workpiece | The number of modes |
| 9 | Nymbl Numatic HZ explorer | Exploded slider, reset view, keyboard orbit, "drag to orbit" stated plainly | Keyboard access to orbit, a visible reset | OrbitControls with damping and keyboard | Arrow keys orbit the anvil when it has focus; a reset button | The control-panel chrome |
| 10 | Shopify Supply Performance Pack (SOTD Dec 2025) | Scroll-synchronised camera through a product scene | Camera keyframes per section, interpolated by scroll | three.js, scroll progress per section | One camera path with a keyframe per chapter | Apparel wiggle effects |
| 11 | Der Baukasten (SOTD Sep 2025) | Modular object assembled on scroll, two strong colours | Assembly as narrative | Custom GLSL, on-scroll 3D | The plate assembles from the struck bar | Toy-like palette |
| 12 | Bruno Simon portfolio (SOTD Jan 2026) | The site is a physical world you push around | Physics makes interaction feel owned | Cannon/Rapier physics, three.js | Terminal Gravity keeps real physics | A whole game world |
| 13 | Zed (zed.dev) | The product interface is the hero, and it is real HTML text | Show the product with specific content (`sum_tree.rs`), not placeholders | HTML/CSS mock of the editor | The editor and terminal stay HTML, with the real boot-sector files | Italic serif headings |
| 14 | Ghostty (ghostty.org) | The home page is a sample of the product | If the product renders text, draw with text | Text rendering in a terminal frame | The terminal on the page behaves like the app's | The ASCII ghost |
| 15 | Warp (warp.dev) | One saturated colour does every job; keyboard-key hints on buttons | A colour with a job | Single accent token | Crimson marks actions and heat; amber only marks live state | Its blue, the lavender ASCII band |
| 16 | Bun (bun.sh) | Install command next to the claim | Give the engineer something to do at once | Copy-to-clipboard command block | The install command sits in the first screen | Benchmark charts (PyxForge has none to show) |
| 17 | htmx (htmx.org) | Plain, specific, working code instead of a hero | Specific dated words beat slogans | Plain HTML | Copy states facts: 512 bytes, 0x7C00, 55 AA | Its deliberately raw layout |
| 18 | three.js manual and examples (color management, PMREM, `webgl_animation_keyframes`, `webgl_interactive_cubes`, `misc_controls_orbit`) | The reference implementations for environment lighting, tone mapping, picking and damped orbit | Neutral tone mapping keeps brand colours; PMREM gives metal something to reflect; raycasting InstancedMesh by `instanceId` | `PMREMGenerator.fromScene`, `NeutralToneMapping`, `Raycaster` | All four are used directly | Their grey demo look |

## 2. What was wrong with the previous site

1. The anvil was a cloud of points over a dark body: at any size it read as sand or concrete, not steel.
2. No surface reflected anything: there was no environment map, so the "metal" had no highlights.
3. The low-poly Blender model was flat-shaded on purpose; at hero size the facets looked unfinished.
4. The silhouette was boxy: the waist, horn and heel had no curvature or fillets.
5. Lighting came from point lights tinted by theme, so form changed with the theme instead of staying physical.
6. No contact shadow: the anvil floated over the floor.
7. The camera sat low and close, with a narrow orbit; dragging turned it only a few degrees sideways.
8. Dragging could not tilt the view at all; there was no zoom and no reset.
9. "Click to strike" played the same hammer swing each time; it did not change anything.
10. The particle distortion that morphed the anvil into code, a cube and a platter destroyed legibility: the code it drew could not be read.
11. Morphing between unrelated shapes (anvil, text, cube, disk) had no continuity; it was a transition, not a story.
12. The Go chapter's "cube" meant nothing without its caption.
13. Particle text bled behind the HTML editor panel, so two copies of the same code competed.
14. Embers and sparks were noise around the object rather than a consequence of anything.
15. The 3D scene was mostly empty dark space next to the text; it did not hold the composition.
16. The hero headline "Edit, build, boot, debug." in wide caps was the same size as the scene and fought it.
17. Four display families plus two monospaces (Sporting Grotesque, Instrument Sans, Departure Mono, JetBrains Mono): no system.
18. The pixel font and the split-flap title animation were decoration, and the pixel-resolve headings flickered.
19. Every chapter opened with a numbered box ("02 EDIT") and an uppercase eyebrow: numbered sections and eyebrows everywhere.
20. Every button carried an arrow or a download icon.
21. Middle dots joined phrases in captions and hints ("drag the anvil to turn it · click to strike").
22. Four cards in a row with a mono "fact" line each, then three columns under the editor: the repeated card and three-column pattern.
23. Coloured left borders on notes and callouts.
24. A pulsing status square next to the version.
25. A blurred, translucent header (backdrop-filter) and glows behind panels.
26. Dithered images and a grain layer added noise.
27. Every section faded and rose in on scroll.
28. The word "real" recurred in marketing copy.
29. The page-wide theme switcher made the 3D colours depend on 24 palettes, which is how the theme colours went stale.
30. Headings were short dramatic fragments ("No browser.", "Take it off the anvil.").
31. The chapter rail on the left (01–09 ticks) duplicated the scroll bar and the headings.
32. On phones the anvil sat behind text with no separation, and the fixed canvas made sections hard to read.
33. The cards' hover only lifted the border colour; nothing about the card responded to the pointer.
34. Seven documentation and report files in `docs/` and two status files at the root described plans already carried out.

## 3. Direction

**One forged object, examined like a machinist would.** PyxForge's mark is an anvil with a crimson
workpiece and an amber spark. The rebuilt site keeps that, but as a finished object: a forged
steel anvil, modelled with fillets and chamfers, lit in a dark studio so its ground face reflects,
standing on its shadow. It is the only 3D object on the home page, and the page's story happens to
the workpiece on it, which is what PyxForge makes:

1. **Hero.** The anvil, a hot bar on its face. Drag turns it any way; arrow keys do too; a reset
   brings it back. The install command sits beside it.
2. **Edit.** The camera comes over the face; the bar carries the source of `boot.asm`, engraved.
3. **Build.** The hammer strikes, the bar is pressed flat into a plate of 512 cells: the real bytes
   of `boot.bin`.
4. **Boot.** The plate stands up; its cells light in load order from 0x7C00; the last two, 55 AA,
   are the signature the BIOS checks.
5. **Debug.** The camera closes on offset 0; hovering any cell names its offset, value and the
   instruction it belongs to.
6. Then the canvas steps back. The Go section, the CLI terminal, the limits and the download are
   plain, well-set HTML.

**Type.** The faces PyxForge draws itself with: Geist (display and text) and JetBrains Mono (code,
data, figures). Hierarchy from size, weight and spacing, not from caps, eyebrows or numbers.

**Colour.** Graphite steel, not warm black and not cream. Crimson does one job: actions and heat.
Amber marks only live state. No gradients, no glows behind text, no blur.

**Rendering.** PMREM studio environment built in code, Khronos Neutral tone mapping, one shadowed
key light, MSAA, device pixel ratio up to 2, no post-processing. The scene renders only while
something moves.

**Motion.** Scroll drives the camera and the workpiece; nothing else fades in. Reduced motion gets
each chapter's final state without travel.
