// Records what the released pyxforge prints, for the documentation and the terminal on the home page.
//
//   node scripts/capture.mjs <folder with pyxforge.com> <folder with boot-sector and hello> <folder with nasm, gcc, gdb>
//
// boot-sector is the example that comes with PyxForge; hello is a new project of the "C program" kind.
// Everything runs with empty settings folders. Use short neutral paths (`subst`), because the output
// shows them. src/data/cli.json is the result.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [app, work, tools] = process.argv.slice(2);
if (!tools) throw new Error('usage: node scripts/capture.mjs <app folder> <work folder> <tools folder>');
const exe = join(app, 'pyxforge.com');
const boot = join(work, 'boot-sector');
const hello = join(work, 'hello');
const home = join(work, 'home');
for (const d of ['Roaming', 'Local']) mkdirSync(join(home, d), { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'pf-'));
const { SystemRoot, windir, ProgramFiles, ComSpec, PATHEXT } = process.env;
const env = { SystemRoot, windir, ProgramFiles, ComSpec, PATHEXT, TEMP: tmp, TMP: tmp, USERPROFILE: home, APPDATA: join(home, 'Roaming'), LOCALAPPDATA: join(home, 'Local'), PATH: `C:\\Windows\\System32;C:\\Windows;${tools}` };

const out = {};
const run = (id, line, cwd = boot) => {
  const r = spawnSync(exe, line.split(' ').filter(Boolean), { cwd, env, encoding: 'utf8', timeout: 60000 });
  out[id] = { command: `pyxforge ${line}`.trim(), exit: r.status, out: r.stdout.replace(/\r\n/g, '\n'), err: r.stderr.replace(/\r\n/g, '\n') };
};
run('version', 'version');
run('version-json', 'version --json');
run('help', 'help');
for (const c of ['open', 'build', 'run', 'inspect', 'info', 'doctor', 'toolchains', 'clean', 'version', 'update', 'help']) run(`help-${c}`, `help ${c}`);
run('build-list', 'build --list');
run('build-list-json', 'build --list --json');
run('build', 'build');
run('build-json', 'build --json');
run('info', 'info');
run('info-json', 'info --json');
run('inspect', 'inspect build/boot.bin');
run('inspect-disasm', 'inspect build/boot.bin --disasm');
run('inspect-json', 'inspect build/boot.bin --disasm --json');
run('doctor', 'doctor');
run('doctor-json', 'doctor --json');
run('doctor-commands', 'doctor --commands');
run('toolchains', 'toolchains');
run('toolchains-json', 'toolchains --json');
run('toolchains-verify', 'toolchains verify python');
run('hello-build', 'build', hello);
run('hello-info', 'info', hello);
run('hello-inspect', 'inspect build/hello.exe', hello);
run('broken', 'build broken', hello);
run('clean', 'clean');
run('no-project', 'build', work);
run('unknown', 'frobnicate');
run('unknown-option', '--frob');
run('run-no-qemu', 'run', hello);
run('bad-profile', 'build kernel');
// The machine never ends by itself: it is stopped after a moment, as Ctrl+C would.
await new Promise((done) => {
  const p = spawn(exe, ['run'], { cwd: boot, env });
  let [o, e] = ['', ''];
  p.stdout.on('data', (d) => (o += d));
  p.stderr.on('data', (d) => (e += d));
  setTimeout(() => spawnSync('taskkill', ['/PID', String(p.pid), '/T', '/F']), 4000);
  p.on('close', () => done((out.run = { command: 'pyxforge run', exit: null, out: o.replace(/\r\n/g, '\n'), err: e.replace(/\r\n/g, '\n') })));
});
const version = JSON.parse(out['version-json'].out);
writeFileSync(new URL('../src/data/cli.json', import.meta.url), `${JSON.stringify({ version: version.version, commit: version.revision, runs: out }, null, 1)}\n`);
console.log(`capture: ${Object.keys(out).length} runs of pyxforge ${version.version}`);
