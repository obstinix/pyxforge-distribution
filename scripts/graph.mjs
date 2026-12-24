// Reads PyxForge's source at a commit and writes the graph the site draws: every package, its files,
// what it imports, how large it is and what its own documentation says it does. Nothing is made up:
// the text on each sheet is a passage of that file, and the bytes are the machine code the compiler
// made from it.
//
//   node scripts/graph.mjs <checkout of obstinix/PyxForge> [program built from it, with symbols]
//   node scripts/graph.mjs <checkout> --check    writes nothing, and fails when graph.json is not up to date
//
// Writes src/data/graph.json (names, links, sizes) and src/data/sheets.json (the passages and bytes).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { layout, radius } from './graph/layout.mjs';

const root = resolve(process.argv[2] ?? '');
const check = process.argv[3] === '--check';
const exe = check ? undefined : process.argv[3];
const here = fileURLToPath(new URL('..', import.meta.url));
const git = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8' }).trim();
const commit = git('rev-parse', 'HEAD');
const tag = git('tag', '--points-at', 'HEAD').split('\n').filter((t) => /^v\d/.test(t))[0] ?? null;
const MODULE = /^module (\S+)/m.exec(readFileSync(join(root, 'go.mod'), 'utf8'))[1];

// The part of the work a package belongs to. A package that is not listed stops the script, so a
// new one is placed by a person.
const GROUPS = {
  edit: ['textbuf', 'syntax', 'lsp', 'outline', 'notes', 'textfile', 'graph', 'trash', 'ui/codeedit', 'ui/mdview', 'ui/explorer', 'ui/graphview'],
  build: ['build', 'config', 'runfile', 'toolchain', 'managed', 'templates', 'listing'],
  boot: ['qemu', 'pty', 'vt', 'term', 'shellint', 'proc', 'ui/termview'],
  debug: ['gdb', 'inspect', 'snapshot', 'ui/hexview'],
  git: ['git', 'diff', 'askpass'],
  window: ['ui/shell', 'ui/kit', 'ui/theme', 'ui/icons', 'ui/commandpalette', 'ui/notifications', 'ui/splash', 'ui/ambience', 'ui/brand', 'ui/mousetest', 'wallpaper'],
  core: ['cli', 'command', 'workspace', 'crash', 'buildinfo', 'update', 'shipdocs'],
};
const groupOf = (path) => {
  if (path.startsWith('tools/')) return 'tools';
  if (path === 'cmd/pyxforge') return 'core';
  if (path === 'examples') return 'build';
  if (path === 'docs/terminal') return 'boot';
  const name = path.replace(/^internal\//, '');
  const g = Object.keys(GROUPS).find((k) => GROUPS[k].includes(name));
  if (!g) throw new Error(`${path} belongs to no group: add it to GROUPS in scripts/graph.mjs`);
  return g;
};

// ---- packages ------------------------------------------------------------------------------
const packages = new Map();
const walk = (dir) => {
  for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules' || e.name === 'testdata' || e.name === 'dist') continue;
    const p = posix.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.go')) {
      const pkg = packages.get(dir) ?? packages.set(dir, { path: dir, files: [], tests: 0, testLines: 0, imports: new Map(), doc: '' }).get(dir);
      const src = readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n');
      const lines = src.split('\n').length - (src.endsWith('\n') ? 1 : 0);
      if (e.name.endsWith('_test.go')) {
        pkg.tests++;
        pkg.testLines += lines;
        continue;
      }
      const block = /^import\s*\(([\s\S]*?)^\)/m.exec(src)?.[1] ?? '';
      for (const m of (block + '\n' + (src.match(/^import .*$/gm) ?? []).join('\n')).matchAll(/"([^"]+)"/g))
        if (m[1].startsWith(MODULE + '/')) {
          const to = m[1].slice(MODULE.length + 1);
          pkg.imports.set(to, (pkg.imports.get(to) ?? 0) + 1); // in how many files
        }
      const doc = /((?:^\/\/.*\n)+)package \w+/m.exec(src)?.[1];
      if (doc && !/^\/\/ (Code generated|go:)/.test(doc) && (!pkg.doc || /^\/\/ (Package|Command) /.test(doc))) pkg.doc = doc.replace(/^\/\/ ?/gm, '').trim();
      pkg.files.push({ name: e.name, lines, src });
    }
  }
};
walk('.');

// The first sentence of a package's documentation, as a phrase that follows its name.
const about = (p) => {
  const text = p.doc.split(/\n\s*\n/)[0].replace(/\s*\n\s*/g, ' ');
  let s = /^(.*?[.])(?:\s+[A-Z]|$)/.exec(text)?.[1] ?? text;
  s = s.replace(/^(Package|Command) \w+ (is |are )?/, '').replace(/\s*\([^)]*\)/g, '').replace(/\s*[.:]+$/, '').replace(/\s+([.,;:])/g, '$1');
  // The mark in the application's logo is not described on this site.
  if (p.path === 'internal/ui/brand') s = "carries PyxForge's identity";
  if (s.length > 190) s = s.split(/[:;]/)[0];
  return s.charAt(0).toUpperCase() + s.slice(1) + '.';
};

// The largest file comes last: it is the front sheet of its stack.
for (const p of packages.values()) p.files.sort((a, b) => a.lines - b.lines || a.name.localeCompare(b.name, 'en'));
const list = [...packages.values()].filter((p) => p.files.length).sort((a, b) => a.path.localeCompare(b.path, 'en'));
const index = new Map(list.map((p, i) => [p.path, i]));
const nodes = list.map((p) => ({
  path: p.path,
  name: p.path.replace(/^internal\/(ui\/)?/, '').replace(/^(cmd|tools|docs)\//, ''),
  group: groupOf(p.path),
  about: about(p),
  lines: p.files.reduce((a, f) => a + f.lines, 0),
  tests: p.testLines,
  files: p.files.map((f) => [f.name, f.lines]),
}));
const links = list.flatMap((p, i) => [...p.imports].filter(([x]) => index.has(x) && index.get(x) !== i).sort().map(([x, n]) => [i, index.get(x), n]));

// ---- sheets --------------------------------------------------------------------------------
const COLS = 52;
const ROWS = 20;
const KEYWORDS = new Set('break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var nil true false'.split(' '));
/** A passage of a file from its first declaration on, with a class for each character. */
const passage = (src) => {
  const all = src.replace(/\t/g, '  ').split('\n');
  let from = all.findIndex((l, i) => i > 0 && /^(func|type) /.test(l));
  if (from < 0) from = all.findIndex((l) => /^(var|const) /.test(l));
  if (from < 0) from = 0;
  while (from > 0 && /^\/\//.test(all[from - 1])) from--;
  return all.slice(from).filter((l) => !/anvil/i.test(l)).slice(0, ROWS).map((l) => l.slice(0, COLS).replace(/[^\x20-\x7e]/g, ' ').trimEnd());
};
/** Token classes: 0 plain, 1 comment, 2 keyword, 3 string or number, 4 name being defined. */
const classes = (line) => {
  const c = new Array(line.length).fill(0);
  for (const m of line.matchAll(/(\/\/.*$)|("(?:[^"\\]|\\.)*"?|`[^`]*`?|'(?:[^'\\]|\\.)*'?)|\b(\d[\w.]*)\b|\b([A-Za-z_]\w*)\b/g)) {
    const k = m[1] ? 1 : m[2] || m[3] ? 3 : KEYWORDS.has(m[4]) ? 2 : /(?:func (?:\([^)]*\) )?|type )$/.test(line.slice(0, m.index)) ? 4 : 0;
    if (k) c.fill(k, m.index, m.index + m[0].length);
  }
  return c.join('');
};

let bytes = {};
if (exe) {
  const tmp = mkdtempSync(join(tmpdir(), 'pyx-graph-'));
  const overlay = join(tmp, 'overlay.json');
  writeFileSync(overlay, JSON.stringify({ Replace: { [join(root, 'tools/sitebytes/main.go')]: join(here, 'scripts/graph/bytes.go.txt') } }));
  bytes = JSON.parse(execFileSync('go', ['run', '-overlay', overlay, './tools/sitebytes', resolve(exe)], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }));
}
const sheets = list.map((p) =>
  p.files.map((f) => {
    const text = passage(f.src);
    return { t: text.join('\n'), c: text.map(classes).join('\n'), b: Buffer.from(bytes[posix.join(p.path, f.name)] ?? '', 'hex').toString('base64') };
  }),
);

// The order Go compiles in: a package waits for everything it imports. Level 0 imports nothing of ours.
const level = nodes.map(() => 0);
for (let changed = true; changed; ) {
  changed = false;
  for (const [a, b] of links) if (level[a] < level[b] + 1) (level[a] = level[b] + 1), (changed = true);
}
nodes.forEach((n, i) => (n.level = level[i]));

// ---- where everything stands ----------------------------------------------------------------
const place = layout(nodes, links);
nodes.forEach((n, i) => {
  n.at = place[i].map((v) => +v.toFixed(2));
  n.r = +radius(n.files.length).toFixed(2);
});

const files = nodes.reduce((a, n) => a + n.files.length, 0);
const out = {
  repo: 'https://github.com/obstinix/PyxForge',
  tag,
  commit,
  totals: { packages: nodes.length, files, lines: nodes.reduce((a, n) => a + n.lines, 0), links: links.length },
  nodes,
  links,
};
if (check) {
  // Places are left out: they are drawing, and the last digit may differ between machines.
  const facts = (g) => JSON.stringify({ ...g, nodes: g.nodes.map(({ at, r, ...n }) => n) });
  if (facts(JSON.parse(readFileSync(join(here, 'src/data/graph.json'), 'utf8'))) !== facts(out)) throw new Error('src/data/graph.json is not what the source says: run this script without --check');
  console.log(`graph: up to date with ${tag ?? commit}`);
  process.exit(0);
}
writeFileSync(join(here, 'src/data/graph.json'), JSON.stringify(out) + '\n');
writeFileSync(join(here, 'src/data/sheets.json'), JSON.stringify({ commit, sheets }) + '\n');
const kb = (f) => (statSync(join(here, f)).size / 1024).toFixed(0);
console.log(`${tag ?? 'no tag'} ${commit.slice(0, 12)}: ${nodes.length} packages, ${links.length} imports, ${files} files, ${out.totals.lines} lines; graph.json ${kb('src/data/graph.json')} KB, sheets.json ${kb('src/data/sheets.json')} KB; bytes for ${Object.keys(bytes).length} files`);
