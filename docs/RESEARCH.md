# Design research

What was looked at, what was learned, and what was decided, so nobody repeats it. Facts about the
product come from the PyxForge repository, never from here.

## Typography

Only fonts whose licence allows self-hosting in a public repository (SIL OFL) are used. Most of the
Awwwards free-fonts collection (https://www.awwwards.com/awwwards/collections/free-fonts/) is free
for personal use only (Pangram Pangram's, for example), so it is a source of ideas, not of files.

Compared in rendered boards (real copy, the anvil, the real palette), with the verdict:

| Face | Licence | Verdict |
|---|---|---|
| Bodoni Moda Italic | OFL | Memorable hairline italic against faceted steel. Too loud as every heading; best kept for a logo or a few editorial lines. |
| Workbench (SCAN, BLED axes) | OFL | The pointer-driven scanline/bleed hover was liked. Reads as a CRT voice; strong in the other theme. |
| Big Shoulders / Stencil | OFL | Industrial and distinctive as a wordmark; condensed caps as a hero is the current Awwwards default. |
| Hubot Sans, Sofia Sans Extra Condensed italic | OFL | Punchy but sporty; crowds the object. |
| Archivo (wdth 62–125) | OFL | Clean and flexible: expanded caps for headings, normal width for reading. |
| Departure Mono | OFL | Restrained pixel mono at 11px multiples; right for labels and code. |
| Anybody, Martian Mono | OFL | Earlier rounds; replaced. |
| Sprat, Ronzino, Sligoil (Collletttivo, Velvetyne) | OFL | Earlier round; rejected as hard to read at size. |
| Monaspace | OFL with reserved names | Cannot be subset under its name; 445 KB unsubset. Rejected. |
| Inter, General Sans, Space Grotesk, Manrope | various | Rejected by the owner as generic. |

## 3D and composition

- Awwwards 3D collection (https://www.awwwards.com/websites/3d/): the strongest pieces stage one
  object large and centred, keep type on a clear grid around it, frame the viewport with small
  labels, and move the camera only when the story changes.
- tovmach.com: strict three-colour discipline, a header that doubles as a chapter counter, numbered
  chapters. Type as architecture; a craft bar, not a look to copy.
- Zynteiro exploded gearbox: scroll scrubs a disassembly without pinning; stagger follows the
  object's real order.
- Zed, Ghostty: the product's own medium (an editor, a terminal) as the hero, not a picture of it.
- r/threejs and r/webdev threads: scroll-jacking is resented (iOS momentum); story-driven 3D works
  only when navigation stays obvious.

Lessons from our own rounds: huge type layered over the object read as clever on desktop but
obstructed the object and the copy; a camera that wanders per chapter made the centrepiece feel
misplaced; floating decorative geometry read as random.

## Download pages

- Go's download page: one featured download, the SHA-256 visible, the archive one click away.
- Auto-detection is resented when wrong, so the detected system is named and changeable in one step.
- "The Download Page Is a Lie" (dev.to, Oct 2026): show the commit a tag points to; the checksum list
  is the contract.

## Performance notes

- The hero letter hover must read all glyph rects before writing any axis (a per-letter
  read/write loop cost 3.6 s of forced reflow on a throttled phone).
- Fetch `workbench.glb` in parallel with the scene chunk, not after it.
- three.js named imports already tree-shake; the WebGL renderer is the bulk and is needed.
