// Writes src/data/reference.json: the commands, shortcuts, settings, configuration keys, tools and lists
// the documentation shows, read out of PyxForge's own source. Nothing in it is written by hand.
//
//   node scripts/reference.mjs <checkout of PyxForge> [--check]
//
// --check writes nothing and fails when the file differs from what the source says. Needs Go and a C
// compiler, as PyxForge does. The checkout is not changed: the program that prints the lists
// (scripts/reference/*.go.txt) is laid over it with Go's -overlay flag. The lists are Windows', which is
// what the site documents first, so run it there.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [dir, flag] = process.argv.slice(2);
if (!dir) throw new Error('usage: node scripts/reference.mjs <checkout of PyxForge> [--check]');
const root = resolve(dir);
const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const git = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8' }).trim();
const slash = (p) => p.replaceAll('\\', '/');

const tmp = mkdtempSync(join(tmpdir(), 'pyxforge-reference-'));
try {
  const Replace = Object.fromEntries(
    [['config', 'internal/config'], ['cli', 'internal/cli'], ['shell', 'internal/ui/shell'], ['main', 'tools/sitedump']].map(([f, at]) => [slash(join(root, at, f === 'main' ? 'main.go' : 'zz_site.go')), slash(here(`./reference/${f}.go.txt`))]),
  );
  writeFileSync(join(tmp, 'overlay.json'), JSON.stringify({ Replace }));
  const out = execFileSync('go', ['run', '-overlay', join(tmp, 'overlay.json'), './tools/sitedump'], { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20, env: { ...process.env, CGO_ENABLED: '1', APPDATA: tmp, LOCALAPPDATA: tmp, XDG_CONFIG_HOME: tmp } });
  const data = JSON.parse(out.slice(out.indexOf('{')));
  // What this computer and this build are, is not reference.
  for (const p of data.settings) p.settings = p.settings.filter((s) => !/^Version /.test(s.title));
  // The shell a new terminal starts is the best one that is installed.
  for (const p of data.settings) for (const s of p.settings) if (s.title === 'Shell') delete s.default;
  data.commands = data.commands.filter((c) => !/^Version /.test(c.title));
  let tag = null;
  try {
    tag = git('describe', '--tags', '--exact-match');
  } catch {
    // Not a release: the file then only names the commit.
  }
  const text = `${JSON.stringify({ tag, commit: git('rev-parse', 'HEAD'), ...data }, null, 1)}\n`;
  const file = here('../src/data/reference.json');
  if (flag === '--check') {
    const kept = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    if (kept !== text) {
      const [old, now] = [kept, text].map((t) => t.split('\n'));
      for (const l of old.filter((x) => !now.includes(x)).slice(0, 40)) console.error(`- ${l}`);
      for (const l of now.filter((x) => !old.includes(x)).slice(0, 40)) console.error(`+ ${l}`);
      throw new Error('src/data/reference.json is not what the source says: - is in the file, + is what it should be');
    }
    console.log(`reference: up to date with ${tag ?? data.commit}`);
  } else {
    writeFileSync(file, text);
    console.log(`reference: ${data.commands.length} commands, ${data.settings.reduce((n, p) => n + p.settings.length, 0)} settings, ${data.config.length} configuration keys, ${data.cli.length} CLI commands from ${tag}`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
