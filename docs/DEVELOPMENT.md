# Development

## Setup

Node.js 22.23.4 or newer (Astro 7.4's minimum), then `npm ci`.

- `npm run build`, then `npx astro preview`, serves the finished pages on http://localhost:4321
  without any server code. The security policy in `dist/_headers` is not applied there.
- `npm run preview` builds and runs the real Worker locally (`wrangler dev`, port 8787): pages and
  `/api/v1`, reading live from GitHub. Nothing needs a Cloudflare account.
- `npm run dev` runs Astro alone with hot reload; `/api` is absent and the pages use the snapshot.

Rebuild (`npm run build`) after changing pages; `wrangler dev` serves `dist/`.

## Release data

`npm run snapshot` refreshes `src/data/releases.json` from GitHub and validates every release.
Commit it when it changes. CI's `releases.yml` does this automatically. `--offline` keeps the
current file; `--strict` exits 2 if any release fails validation.

## The documentation and the graph

After a PyxForge release, make them again on Windows, with Go, a C compiler, NASM and QEMU:

```sh
git clone --branch v<version> https://github.com/obstinix/PyxForge.git ../app
node scripts/graph.mjs ../app
node scripts/block.mjs                                              # the print of the block, from the graph's data
node scripts/reference.mjs ../app
node scripts/capture.mjs <app folder> <work folder> <tools folder>  # the released program's own output
node scripts/pictures.mjs ../PyxForge ../pictures                   # the pictures of the app
```

The head of each script says what it needs. A new package has to be given a part of the work in
`scripts/graph.mjs`, and a new key of `pyxforge.toml` a description in `src/lib/config-keys.ts`; both stop
with a message until that is done. The pictures in `src/assets/shots` come from PyxForge's own
`tools/snapshot`, in Smoked Kraft with the crimson accent; their scenes are in `scripts/pictures`.

## The background and the still pictures

The picture behind every page is made in Blender 5.3 by a script, in a wide and a tall version, and then graded
and cut into its parts:

```sh
blender --factory-startup -b -P scripts/art/compass.py -- wide ../wide.png
python scripts/art/finish.py wide ../wide.png src/assets/art        # needs numpy and Pillow
```

Everything that is drawn live has a still picture for browsers that cannot draw it. After a change to the
background, the block, the graph or the engraving, make them again: open the page, let everything arrive, and
take the address that the console gives.

| Picture | Page and window | In the console |
|---|---|---|
| `src/assets/art/still-wide.webp`, `still-tall.webp` | `/` at 1440 × 900; at 390 × 844 with two pixels to one | `ascii.still()` |
| `src/assets/still/block.webp` | `/` at 1440 × 900 with two pixels to one, cut to the block's square and 5 % around it | `block.still()` |
| `src/assets/still/explore.webp`, `explore-tall.webp` | `/explore` at 1500 × 920; at 390 × 844 with two pixels to one; both cut to what is on them, with nothing behind it | `graph.scene.draw(); graph.canvas.toDataURL()` |
| `src/assets/still/engraving.webp` | The end of any page, 1790 pixels wide | `engraving.still()` |

The engraving is made from the numbers of `scripts/art/compass.py`, not from its picture. When those change, change
`src/engraving/scene.ts` too; the script prints the waves that belong there.

When the logo of Fyne changes, put the new picture into `src/assets/marks` and find its parts again:

```sh
python scripts/marks.py src/assets/marks/fyne.png src/assets/marks/fyne-parts.json   # needs numpy and Pillow
```

## The small machine

The assembler and the processor of the desk are compared with the real ones. A script asks NASM how it writes
each line of `scripts/machine/instructions.txt` and what it says to the mistakes in `mistakes.txt`, and boots
an i386 in QEMU that tries instructions on random registers and calls its BIOS. The answers are kept in
`tests/fixtures/machine`, so the tests need neither:

```sh
node scripts/machine.mjs nasm qemu-system-i386
```

Somebody who gives the machine a new instruction adds it to the table in `src/panels/i8086.ts` and to
`instructions.txt`, and runs this again. On purpose it differs from NASM 3.01 in two things: it asks for the
size of an operand where NASM takes a byte, and it leaves out what NASM adds when a first mistake moves labels.

## Tests

`npm test` runs all of these:

| File | What it checks |
|---|---|
| `releases.test.ts`, `worker.test.ts` | Versions, channels, validation and updates against real releases and their `SHA256SUMS`; every API route, its limits and its fallbacks |
| `docs.test.ts` | Links, pictures, and that pages, lists and settings match the generated data |
| `block.test.ts` | The thirty bricks are a P and an F, and carry real lines of real files; they fall, stay in the room and come to rest |
| `graph.test.ts` | Every file of the graph is a slab with its own lines; the packages fall on the floor, come to rest and go home again |
| `drawer.test.ts` | The drawer's outline is one closed line that grows without a jump; its spring can be caught half way |
| `search.test.ts` | The first answer to common questions is the right page, and everything the search control types by itself has an answer |
| `writing.test.ts` | The huge letters stay in their room, say what was typed, and stay where they are while somebody types on or erases |
| `bodies.test.ts` | Flat boxes fall, stack, stay in the room, go past each other when they may, and come to rest |
| `asm86.test.ts` | The assembler writes the bytes, the listing and the messages that NASM writes, for the project's boot sector, for every instruction it knows and for a hundred mistakes |
| `emu86.test.ts` | The processor and the BIOS do what an i386 in QEMU did; the boot sector does what it should, and one that somebody typed over does no harm |
| `shell.test.ts` | Building, booting, breakpoints, files and completion in the terminal; `pyxforge` says what the released program said |
| `engraving.test.ts` | The solid of the engraving is whole, faces outwards, and is as large as the compass it copies |
| `marks.test.ts` | Every logo names its source and licence; Go's is the published file and does not move, Fyne's is whole when it is cut |
| `highlight.test.ts` | The colours of code leave the text as it is, whatever somebody types into the editor |
| `commands.test.ts` | Windows paths in commands that can be copied |

## Testing the install scripts

The scripts accept two variables for testing only:

| Variable | Effect |
|---|---|
| `PYXFORGE_GITHUB_API` | where release data comes from (default `https://api.github.com`) |
| `PYXFORGE_DOWNLOAD_BASE` | `install.sh` only: where files come from (default the GitHub release URL) |

Neither test installs PyxForge on your machine:

```powershell
powershell -ExecutionPolicy Bypass -File tests\install\install-ps1.ps1   # -Check and -DownloadOnly
```

```sh
sh tests/install/install-sh.sh   # Linux; a stand-in package in a throwaway home folder
```

They run against the real releases and against `tests/install/stub-github.mjs`, a local stand-in for
GitHub with the old file names, a stable release, files that must be refused, and a Linux package.
`tests/install/channels.mjs` reads which channels have a release, so the expectations follow GitHub.

CI runs both scripts for real on clean `ubuntu-latest` and `windows-latest` runners
(`.github/workflows/ci.yml`), including a full silent install and uninstall on Windows.
