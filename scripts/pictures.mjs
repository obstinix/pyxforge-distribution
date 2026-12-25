// Makes the pictures of the app (src/assets/shots) with PyxForge's own tools/snapshot, which draws the
// real window without showing it. Run on Windows after a release, with Go, a C compiler, NASM, Clang,
// LLD, clangd, QEMU and GDB on PATH:
//
//   node scripts/pictures.mjs <app checkout, in a folder called PyxForge> <empty work folder> [scene …]
//
// The scenes are scripts/pictures/scenes.go. They are laid over the checkout with Go's -overlay, so the
// checkout stays as it is, and the settings of an installed PyxForge are not touched. The pictures show
// paths, so the work folder and the checkout are given the drive letters W: and P: for as long as it runs.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const [app, work, ...only] = process.argv.slice(2).map((a, i) => (i < 2 ? resolve(a) : a));
if (!work || process.platform !== 'win32' || basename(app) !== 'PyxForge') throw new Error('usage, on Windows: node scripts/pictures.mjs <…/PyxForge> <work folder> [scene …]');
const run = (cmd, args, options = {}) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit', ...options });
  if (r.status) throw new Error(`${cmd} ended with ${r.status}`);
};

// Which part of a scene each picture shows, in pixels of the picture at twice its size: left, top, width,
// height. A scene that is not here is used whole, under its own name.
const PARTS = {
  'tour-edit': { 'tour-edit': [620, 72, 1380, 862] },
  'narrow-edit': { 'narrow-edit': [104, 72, 980, 588] },
  'tour-problems': { 'tour-problems': [104, 392, 1132, 708], 'narrow-problems': [104, 460, 896, 660] },
  'tour-boot': { 'tour-boot': [104, 352, 1440, 898], 'narrow-boot': [104, 784, 920, 460] },
  'tour-debug': { 'tour-debug': null },
  'card-debug': { 'panel-debug': [118, 225, 1034, 716] },
  'narrow-debug': { 'narrow-debug': [104, 774, 880, 658] },
  wizard: { wizard: [472, 200, 1616, 1200] },
  kernel: { kernel: null, 'mid-kernel': [788, 73, 2312, 1822], 'narrow-kernel': [2322, 120, 776, 1196] },
  stopped: { stopped: null },
};
const SCENES = ['edit', 'build', 'disasm', 'hex', 'program', 'terminal', 'palette', 'settings-machine', 'settings-appearance', 'settings-hotkeys', 'wizard', 'toolchains', 'graph', 'notes', 'git', ...Object.keys(PARTS)];
const wanted = only.length ? only : [...new Set(SCENES)];

for (const [to, from] of [['boot-sector', join(app, 'examples', 'boot-sector')], ['hello', join(here, 'pictures', 'hello')], ['kernel', join(here, 'pictures', 'kernel')], ['kernel64', join(here, 'pictures', 'kernel64')]])
  if (!existsSync(join(work, to))) cpSync(from, join(work, to), { recursive: true });
for (const d of ['home', 'temp', 'out']) mkdirSync(join(work, d), { recursive: true });

// tools/snapshot with one line more: the scenes of the website after its own.
const main = readFileSync(join(app, 'tools', 'snapshot', 'main.go'), 'utf8');
const loop = '\tfor _, sc := range scenarios {';
if (!main.includes(loop)) throw new Error('tools/snapshot/main.go has changed: say where the scenes belong');
writeFileSync(join(work, 'main.go'), main.replace(loop, `\tscenarios = append(scenarios, siteScenes()...)\n${loop}`));
const overlay = { [join(app, 'tools', 'snapshot', 'main.go')]: join(work, 'main.go'), [join(app, 'tools', 'snapshot', 'zz_site.go')]: join(here, 'pictures', 'scenes.go'), [join(app, 'internal', 'ui', 'shell', 'zz_site.go')]: join(here, 'pictures', 'shell.go') };
writeFileSync(join(work, 'overlay.json'), JSON.stringify({ Replace: overlay }));
const exe = join(work, 'snapshot.exe');
run('go', ['build', '-overlay', join(work, 'overlay.json'), '-o', exe, './tools/snapshot'], { cwd: app, env: { ...process.env, CGO_ENABLED: '1' } });

for (const drive of ['W:\\', 'P:\\']) if (existsSync(drive)) throw new Error(`${drive} is in use: the pictures need it for a moment`);
run('subst', ['W:', work]);
try {
  run('subst', ['P:', dirname(app)]);
  const env = { ...process.env, APPDATA: 'W:\\home', LOCALAPPDATA: 'W:\\home', USERPROFILE: 'W:\\home', TMP: 'W:\\temp', TEMP: 'W:\\temp' };
  // Git names a repository by its real path, not by the drive letter it was given here.
  const real = { TMP: join(work, 'temp'), TEMP: join(work, 'temp') };
  // One after the other: two of them would ask for the same debugging port.
  for (const scene of wanted) run(exe, ['-root', 'P:\\PyxForge', '-out', 'W:\\out', '-scale', '2', '-only', `site-${scene}-`], { env: scene === 'git' ? { ...env, ...real } : env });
} finally {
  spawnSync('subst', ['W:', '/D']);
  spawnSync('subst', ['P:', '/D']);
}
for (const scene of wanted)
  for (const [name, part] of Object.entries(PARTS[scene] ?? { [scene]: null })) {
    let picture = sharp(join(work, 'out', `site-${scene}-source.png`));
    if (part) picture = picture.extract({ left: part[0], top: part[1], width: part[2], height: part[3] });
    await picture.webp({ quality: 88 }).toFile(join(here, '..', 'src', 'assets', 'shots', `${name}.webp`));
    console.log(`${name}.webp`);
  }
