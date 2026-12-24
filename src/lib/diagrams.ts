// The documentation's diagrams, drawn like the graph: sheets with a title bar, joined by strings that
// run from what asks to what answers. Laid out by hand on a grid; the text is real text.
import { esc } from './highlight';

interface Sheet {
  id: string;
  x: number;
  y: number;
  title: string;
  lines?: string[];
  group?: string;
  w?: number;
}
interface Diagram {
  title: string;
  /** What a reader who cannot see it should know. */
  text: string;
  cols: number;
  rows: number;
  sheets: Sheet[];
  /** From, to, and a word on the string. */
  links: [string, string, string?][];
  /** Column and row of each sheet on a phone, where turning the drawing is not enough. */
  phone?: Record<string, [number, number]>;
}

const CW = 214;
const RH = 128;
const W = 164;
const H = 78;

export const DIAGRAMS: Record<string, Diagram> = {
  loop: {
    title: 'From source to a paused machine',
    text: 'You edit boot.asm. Build runs NASM as pyxforge.toml says and writes boot.bin. Run starts QEMU with boot.bin. Debug starts QEMU paused and connects GDB to it, and the panels show what GDB reads.',
    cols: 4,
    rows: 2,
    sheets: [
      { id: 'edit', x: 0, y: 0, title: 'Editor', lines: ['boot.asm'], group: 'edit' },
      { id: 'toml', x: 0, y: 1, title: 'pyxforge.toml', lines: ['[profiles.boot]', '[qemu]'], group: 'build' },
      { id: 'build', x: 1, y: 0, title: 'NASM', lines: ['build/boot.bin', 'build/boot.lst'], group: 'build' },
      { id: 'qemu', x: 2, y: 0, title: 'QEMU', lines: ['screen, serial port'], group: 'boot' },
      { id: 'gdb', x: 2, y: 1, title: 'GDB', lines: ['127.0.0.1:1234'], group: 'debug' },
      { id: 'view', x: 3, y: 1, title: 'Panels', lines: ['registers, memory', 'disassembly, map'], group: 'debug' },
    ],
    links: [['edit', 'build', 'build'], ['toml', 'build'], ['build', 'qemu', 'run'], ['gdb', 'qemu', 'debug'], ['gdb', 'view']],
  },
  architecture: {
    title: 'What starts what',
    text: 'The program has two faces, the window and the command line. Both call the same packages, and those own every program PyxForge starts: language servers, shells, compilers, GDB, QEMU and Git.',
    cols: 4,
    rows: 4,
    phone: { cmd: [0, 0], shell: [0, 1], cli: [1, 1], lsp: [0, 2], term: [0, 3], build: [1, 2], dbg: [1, 3] },
    sheets: [
      { id: 'cmd', x: 0, y: 1, title: 'cmd/pyxforge', lines: ['one program'], group: 'core' },
      { id: 'shell', x: 1, y: 0, title: 'ui/shell', lines: ['the window'], group: 'window' },
      { id: 'cli', x: 1, y: 2, title: 'cli', lines: ['the command line'], group: 'core' },
      { id: 'lsp', x: 2, y: 0, title: 'lsp', lines: ['language servers'], group: 'edit' },
      { id: 'term', x: 2, y: 1, title: 'term, vt, pty', lines: ['shells'], group: 'boot' },
      { id: 'build', x: 2, y: 2, title: 'build, config', lines: ['pyxforge.toml'], group: 'build' },
      { id: 'dbg', x: 2, y: 3, title: 'gdb, qemu', lines: ['debugger, machine'], group: 'debug' },
      { id: 'p1', x: 3, y: 0, title: 'clangd, gopls …' },
      { id: 'p2', x: 3, y: 1, title: 'PowerShell, bash …' },
      { id: 'p3', x: 3, y: 2, title: 'NASM, GCC, Cargo …' },
      { id: 'p4', x: 3, y: 3, title: 'GDB, QEMU' },
    ],
    links: [['cmd', 'shell'], ['cmd', 'cli'], ['shell', 'lsp'], ['shell', 'term'], ['shell', 'build'], ['shell', 'dbg'], ['cli', 'build'], ['cli', 'dbg'], ['lsp', 'p1'], ['term', 'p2'], ['build', 'p3'], ['dbg', 'p4']],
  },
  debugging: {
    title: 'How the debugger reaches your program',
    text: 'PyxForge speaks GDB’s machine interface over a pipe. For a program on your computer GDB starts it. For a guest, GDB connects to QEMU’s stub on a port of this computer only, and PyxForge steers QEMU itself over QMP.',
    cols: 4,
    rows: 2,
    sheets: [
      { id: 'px', x: 0, y: 0, title: 'PyxForge', lines: ['panels, breakpoints'], group: 'window' },
      { id: 'gdb', x: 1, y: 0, title: 'GDB', lines: ['machine interface'], group: 'debug' },
      { id: 'prog', x: 2, y: 0, title: 'Your program', lines: ['C, C++, Rust'], group: 'edit' },
      { id: 'qemu', x: 2, y: 1, title: 'QEMU', lines: ['GDB stub, QMP'], group: 'boot' },
      { id: 'guest', x: 3, y: 1, title: 'The guest', lines: ['your boot sector', 'or kernel'], group: 'boot' },
    ],
    links: [['px', 'gdb', 'GDB/MI'], ['gdb', 'prog', 'starts'], ['gdb', 'qemu', 'port 1234'], ['px', 'qemu', 'QMP'], ['qemu', 'guest', 'runs']],
  },
  lookup: {
    title: 'Where a tool is looked for',
    text: 'In this order: the path you chose in Doctor, a copy shipped with PyxForge, a toolchain PyxForge installed, PATH, and the folders the tool’s own installer uses. The first one found is used.',
    cols: 5,
    rows: 1,
    sheets: [
      { id: 'a', x: 0, y: 0, title: 'Doctor', lines: ['a path you chose'], group: 'build' },
      { id: 'b', x: 1, y: 0, title: 'Shipped', lines: ['Git, on Windows'], group: 'core' },
      { id: 'c', x: 2, y: 0, title: 'Installed', lines: ['by PyxForge'], group: 'core' },
      { id: 'd', x: 3, y: 0, title: 'PATH', lines: ['your own tools'], group: 'core' },
      { id: 'e', x: 4, y: 0, title: 'Usual folders', lines: ['C:\\Program Files\\qemu'], group: 'core' },
    ],
    links: [['a', 'b', 'else'], ['b', 'c', 'else'], ['c', 'd', 'else'], ['d', 'e', 'else']],
  },
  graph: {
    title: 'How the project graph is made',
    text: 'PyxForge walks the project’s files, a parser for each language reads the links its lines state, names are resolved to files, and a layout running on its own places the nodes. No program is run to find a link.',
    cols: 4,
    rows: 1,
    sheets: [
      { id: 'a', x: 0, y: 0, title: 'Files', lines: ['up to 20,000'], group: 'edit' },
      { id: 'b', x: 1, y: 0, title: 'Parsers', lines: ['includes, imports,', 'calls, note links'], group: 'build' },
      { id: 'c', x: 2, y: 0, title: 'Resolve', lines: ['a name to a file'], group: 'core' },
      { id: 'd', x: 3, y: 0, title: 'Layout', lines: ['forces, off the', 'drawing thread'], group: 'window' },
    ],
    links: [['a', 'b'], ['b', 'c'], ['c', 'd']],
  },
};

export function diagram(name: string): string {
  const d = DIAGRAMS[name];
  if (!d) throw new Error(`no diagram called ${name}`);
  const tall = upright(d);
  return `<figure class="diagram"><div class="diagram-box">${draw(d, 'is-wide')}${draw(tall, 'is-tall')}</div><figcaption>${esc(d.text)}</figcaption></figure>`;
}

/** The same sheets from top to bottom. Programs that only close a line are left to the words below. */
function upright(d: Diagram): Diagram {
  const sheets = d.sheets.filter((s) => s.lines);
  const kept = new Set(sheets.map((s) => s.id));
  const at = d.phone ?? Object.fromEntries(sheets.map((s) => [s.id, [s.y, s.x]]));
  const placed = sheets.map((s) => ({ ...s, x: at[s.id][0], y: at[s.id][1] }));
  return { ...d, sheets: placed, links: d.links.filter(([a, b]) => kept.has(a) && kept.has(b)), cols: Math.max(...placed.map((s) => s.x)) + 1, rows: Math.max(...placed.map((s) => s.y)) + 1 };
}

function draw(d: Diagram, shape: string): string {
  const at = new Map(d.sheets.map((s) => [s.id, s]));
  const w = d.cols * CW - (CW - W) + 4;
  const h = d.rows * RH - (RH - H) + 14;
  const box = (s: Sheet) => ({ x: s.x * CW + 2, y: s.y * RH + 6 });
  const links = d.links.map(([a, b, word]) => {
    const [p, q] = [box(at.get(a)!), box(at.get(b)!)];
    const same = p.x === q.x;
    const back = q.x < p.x;
    // The sheet behind shows five pixels above and to the right.
    const [x1, y1] = same ? [p.x + W / 2, q.y > p.y ? p.y + H : p.y - 5] : [back ? p.x : p.x + W + 5, p.y + H / 2];
    const [x2, y2] = same ? [q.x + W / 2, q.y > p.y ? q.y - 5 : q.y + H] : [back ? q.x + W + 5 : q.x, q.y + H / 2];
    const bend = same ? `C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2}` : `C${x1 + (x2 - x1) / 2} ${y1} ${x1 + (x2 - x1) / 2} ${y2}`;
    const g = at.get(b)!.group ?? 'core';
    const dy = Math.sign(y2 - y1) || 1;
    const tip = same ? `M${x2 - 4} ${y2 - 7 * dy}l4 ${7 * dy}l4 ${-7 * dy}` : `M${x2 - (back ? -7 : 7)} ${y2 - 4}l${back ? -7 : 7} 4l${back ? 7 : -7} 4`;
    const label = word ? `<text x="${(x1 + x2) / 2 + (same ? 9 : 0)}" y="${(y1 + y2) / 2 - (same ? -4 : 8)}" class="word${same ? ' is-beside' : ''}">${esc(word)}</text>` : '';
    return `<g data-group="${g}"><path d="M${x1} ${y1}${bend} ${x2} ${y2}" class="string"/><path d="${tip}" class="tip"/>${label}</g>`;
  });
  const sheets = d.sheets.map((s) => {
    const { x, y } = box(s);
    const back = s.lines ? `<rect x="${x + 5}" y="${y - 5}" width="${W}" height="${H}" class="behind"/>` : '';
    return `<g data-group="${s.group ?? 'tools'}"${s.lines ? '' : ' class="outside"'}>${back}<rect x="${x}" y="${y}" width="${W}" height="${H}" class="sheet"/>${s.lines ? `<rect x="${x}" y="${y}" width="${W}" height="25" class="band"/>` : ''}<text x="${x + 11}" y="${y + (s.lines ? 17 : H / 2 + 5)}" class="name">${esc(s.title)}</text>${(s.lines ?? []).map((l, i) => `<text x="${x + 11}" y="${y + 45 + i * 18}" class="line">${esc(l)}</text>`).join('')}</g>`;
  });
  return `<svg class="${shape}" viewBox="0 0 ${w + 6} ${h}" width="${w + 6}" height="${h}" role="img" aria-label="${esc(d.title)}">${links.join('')}${sheets.join('')}</svg>`;
}
