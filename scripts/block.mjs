// Writes src/data/block.json: for each of the thirty bricks of the block on the home page, a file of
// PyxForge and the lines of it that are printed on the brick. Taken from src/data/sheets.json, so run it
// after scripts/graph.mjs.
//
//   node scripts/block.mjs
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { CELLS, COLS, LINES } from '../src/block/shape.ts';

const read = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}`, import.meta.url), 'utf8'));
const graph = read('graph.json');
const { commit, sheets } = read('sheets.json');

// Which package is on which brick, in the order of CELLS: the front of a row first, then its right side,
// then what is only seen from above or behind. The rows go the way the work goes.
const PACKAGES = [
  ...['textbuf', 'syntax', 'lsp', 'ui/codeedit'], ...['ui/explorer', 'outline', 'graph'],
  ...['ui/shell', 'ui/commandpalette', 'ui/termview', 'inspect', 'ui/hexview', 'notes', 'workspace', 'cli', 'update'],
  ...['config', 'build'],
  ...['toolchain', 'runfile', 'managed', 'templates', 'git', 'diff'],
  ...['qemu', 'term', 'pty', 'vt'],
  'gdb',
  'snapshot',
];
if (PACKAGES.length !== CELLS.length) throw new Error(`${CELLS.length} bricks, but ${PACKAGES.length} packages`);

/** The passages in sheets.json end at this column, some of them in the middle of a word. */
const CUT = 52;
/** Long lines go on in the next row, as in a narrow terminal, and break between words where they can. */
const wrap = (text) => {
  const rows = [];
  for (let line of text.split('\n')) {
    line = (line.length >= CUT ? line.replace(/\s*\S*$/, '') : line).trimEnd();
    while (line.length > COLS) {
      const space = line.lastIndexOf(' ', COLS);
      const sign = Math.max(...[...'.,({['].map((c) => line.lastIndexOf(c, COLS - 1) + 1));
      const at = space > COLS - 9 ? space : sign > COLS - 9 ? sign : COLS;
      rows.push(line.slice(0, at).trimEnd());
      line = line.slice(at).trimStart();
    }
    if (line) rows.push(line);
  }
  return rows;
};

const bricks = PACKAGES.map((name) => {
  const i = graph.nodes.findIndex((n) => n.path === `internal/${name}`);
  if (i < 0) throw new Error(`PyxForge has no package internal/${name}: change PACKAGES in scripts/block.mjs`);
  // The largest file stands for the package; what it does not fill goes on with its next one.
  const files = graph.nodes[i].files;
  const rows = [];
  for (let k = files.length - 1; rows.length < LINES; k = k ? k - 1 : files.length - 1) rows.push(...wrap(sheets[i][k].t));
  return { package: graph.nodes[i].path, file: files.at(-1)[0], lines: rows.slice(0, LINES).join('\n') };
});
const out = new URL('../src/data/block.json', import.meta.url);
writeFileSync(out, `${JSON.stringify({ commit, bricks })}\n`);
console.log(`${bricks.length} bricks, ${LINES} lines each; block.json ${(statSync(out).size / 1024).toFixed(1)} KB`);
