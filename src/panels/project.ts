// What `pyxforge build`, `run` and `inspect` do in the terminal of the home page. They really read
// pyxforge.toml and really assemble; what they print is worded as the released program words it, down to
// what it says about a broken file. Paths are those of the page.
import { assemble, say, type Built } from './asm86';
import { ORG } from './emu86';
import { dump, type Files } from './files';
import { read, write } from './i8086';

export const FILE = 'pyxforge.toml';

// ---- pyxforge.toml ------------------------------------------------------------------------------------

type Value = string | number | boolean | Value[] | Table;
interface Table {
  [key: string]: Value;
}
class Bad extends Error {}

/** Reads as much TOML as a project file has: tables, texts, numbers, true and false, and lists. */
export function toml(source: string): Table {
  const root: Table = {};
  const text = source.replace(/\r\n/g, '\n');
  let i = 0;
  let table = root;
  let where = '';
  let key = '';
  const fail = (what: string, at = i): never => {
    throw new Bad(`toml: line ${text.slice(0, at).split('\n').length} (last key "${key || where}"): ${what}`);
  };
  const shown = (c: string | undefined) => (c === undefined ? 'EOF' : c === '\n' ? "'\\n'" : `'${c}'`);
  const blank = (lines: boolean) => {
    for (;;) {
      if (text[i] === '#') while (i < text.length && text[i] !== '\n') i++;
      else if (text[i] === ' ' || text[i] === '\t' || (lines && text[i] === '\n')) i++;
      else return;
    }
  };
  const name = (): string => {
    if (text[i] === '"' || text[i] === "'") return string();
    const m = /^[\w-]+/.exec(text.slice(i));
    if (!m) return fail(`expected a key but found ${shown(text[i])} instead`);
    i += m[0].length;
    return m[0];
  };
  const string = (): string => {
    const quote = text[i++];
    let out = '';
    for (; text[i] !== quote; i++) {
      if (text[i] === undefined || text[i] === '\n') return fail('strings cannot contain newlines');
      if (text[i] === '\\' && quote === '"') out += ({ n: '\n', t: '\t', r: '\r', '"': '"', '\\': '\\' } as Record<string, string>)[text[++i]] ?? fail(`invalid escape character ${shown(text[i])}`);
      else out += text[i];
    }
    i++;
    return out;
  };
  const value = (): Value => {
    const c = text[i];
    if (c === '"' || c === "'") return string();
    if (c === '[') {
      const out: Value[] = [];
      i++;
      for (;;) {
        blank(true);
        if (text[i] === ']') return i++, out;
        out.push(value());
        blank(true);
        if (text[i] === ',') i++;
        else if (text[i] !== ']') return fail(`expected a comma (',') or array terminator (']'), but got ${shown(text[i])}`);
      }
    }
    const m = /^(true|false|[+-]?\d[\d_]*(?:\.\d+)?)(?![\w])/.exec(text.slice(i));
    if (!m) {
      const word = /^[A-Za-z]\w*/.exec(text.slice(i));
      return fail(word ? `expected value but found "${word[0]}" instead` : `expected value but found ${shown(c)} instead`);
    }
    i += m[0].length;
    return m[1] === 'true' ? true : m[1] === 'false' ? false : Number(m[1].replace(/_/g, ''));
  };
  for (;;) {
    blank(true);
    if (i >= text.length) return root;
    const path: string[] = [];
    const header = text[i] === '[';
    if (header) i++;
    key = '';
    for (;;) {
      blank(false);
      path.push(name());
      blank(false);
      if (text[i] !== '.') break;
      i++;
    }
    const inside = (from: Table, names: string[]): Table =>
      names.reduce((t, n) => {
        const next = (t[n] ??= {});
        return typeof next === 'object' && !Array.isArray(next) ? next : fail(`Key '${names.join('.')}' has already been defined.`);
      }, from);
    if (header) {
      if (text[i] !== ']') fail(`expected '.' or ']' to end table name, but got ${shown(text[i])} instead`, i + 1);
      i++;
      where = path.join('.');
      table = inside(root, path);
    } else {
      if (text[i] !== '=') fail(`expected '.' or '=', but got ${shown(text[i])} instead`);
      i++;
      key = [where, ...path].filter(Boolean).join('.');
      blank(false);
      const from = i;
      const v = value();
      const last = path.pop()!;
      const to = inside(table, path);
      if (last in to) fail(`Key '${key}' has already been defined.`, from);
      to[last] = v;
    }
    blank(false);
    key = '';
    if (i < text.length && text[i] !== '\n') fail(`expected a top-level item to end with a newline, comment, or EOF, but got ${shown(text[i])} instead`);
  }
}

export interface Profile {
  name: string;
  tool: string;
  args: string[];
  description: string;
  needs: string[];
}
export interface Project {
  root: string;
  name: string;
  profiles: Profile[];
  qemu: { image: string } | null;
  warnings: string[];
}
const KEYS: Record<string, string[]> = {
  '': ['project', 'profiles', 'qemu', 'gdb', 'notes', 'tasks', 'editor'],
  project: ['name', 'description', 'version'],
  profile: ['tool', 'args', 'description', 'depends_on', 'env', 'gdb', 'run', 'dir'],
  qemu: ['executable', 'machine', 'memory', 'cpu', 'boot_image', 'kernel', 'extra_args', 'debug', 'append', 'initrd'],
};

/** Finds and reads the project of a folder, or says in PyxForge's words why there is none. */
export function project(files: Files, cwd: string): Project | string {
  let root = cwd;
  while (files.is(`${root === '/' ? '' : root}/${FILE}`) !== 'file') {
    if (root === '/') return `no ${FILE} in ${cwd} or its parents`;
    root = files.parent(root);
  }
  const path = files.at(FILE, root);
  let t: Table;
  try {
    t = toml(files.text(path) ?? '');
  } catch (e) {
    if (!(e instanceof Bad)) throw e;
    return `${path}: Failed to parse ${path}: ${e.message}`;
  }
  const table = (v: Value | undefined): Table | null => (v !== null && typeof v === 'object' && !Array.isArray(v) ? v : null);
  const text = (v: Value | undefined) => (typeof v === 'string' ? v : '');
  const about = table(t.project);
  if (!about) return `${path}: Failed to parse ${path}: missing field \`project\``;
  if (!('name' in about)) return `${path}: Failed to parse ${path}: missing field \`name\` in [project]`;
  if (!text(about.name)) return `${path}: project.name must not be empty`;
  const warnings: string[] = [];
  const strange = (from: Table, known: string[], where: string) => Object.keys(from).forEach((k) => known.includes(k) || warnings.push(`unknown key ${where}${k} is ignored`));
  strange(t, KEYS[''], '');
  strange(about, KEYS.project, 'project.');
  const profiles: Profile[] = [];
  for (const [name, v] of Object.entries(table(t.profiles) ?? {})) {
    const p = table(v);
    if (!p) continue;
    if (typeof p.tool !== 'string') return `${path}: Failed to parse ${path}: missing field \`tool\` in [profiles.${name}]`;
    strange(p, KEYS.profile, `profiles.${name}.`);
    const list = (x: Value | undefined) => (Array.isArray(x) ? x.map(String) : []);
    profiles.push({ name, tool: p.tool, args: list(p.args), description: text(p.description), needs: list(p.depends_on) });
  }
  for (const p of profiles) for (const n of p.needs) if (!profiles.some((x) => x.name === n)) return `${path}: Profile '${p.name}' depends on '${n}', which does not exist`;
  const q = table(t.qemu);
  if (q) strange(q, KEYS.qemu, 'qemu.');
  if (q && !('boot_image' in q)) return `${path}: Either qemu.boot_image or qemu.kernel must be specified inside [qemu]`;
  if (q && !text(q.boot_image)) return `${path}: qemu.boot_image must not be empty if configured`;
  return { root, name: text(about.name), profiles, qemu: q && { image: text(q.boot_image) }, warnings };
}

// ---- building ------------------------------------------------------------------------------------------

export interface Result {
  ok: boolean;
  errors: number;
  warnings: number;
  /** What was assembled last. */
  built: Built | null;
  /** Why a step could not even begin. */
  reason: string;
}
type Print = (text: string) => void;

/** The profiles that a build runs, those they need first; or why it cannot. */
export function order(p: Project, wanted: string[]): string[] | string {
  const out: string[] = [];
  const names = wanted.length ? wanted : p.profiles.filter((x) => !p.profiles.some((y) => y.needs.includes(x.name))).map((x) => x.name);
  const visit = (name: string, on: string[]): string | null => {
    if (out.includes(name)) return null;
    const one = p.profiles.find((x) => x.name === name);
    if (!one) return `Unknown profile '${name}'. Available profiles: [${p.profiles.map((x) => x.name).join(', ')}]`;
    if (on.includes(name)) return `Dependency cycle: ${[...on.slice(on.indexOf(name)), name].join(' -> ')}`;
    for (const n of one.needs) {
      const bad = visit(n, [...on, name]);
      if (bad) return bad;
    }
    out.push(name);
    return null;
  };
  for (const n of names) {
    const bad = visit(n, []);
    if (bad) return bad;
  }
  return out;
}

/** The one tool of this page: nasm, which writes flat binaries. */
function nasm(files: Files, root: string, args: string[], print: Print): { exit: number; built: Built | null; errors: number; warnings: number } {
  let [source, out, list] = ['', '', ''];
  const no = (text: string) => (print(text), { exit: 1, built: null, errors: 1, warnings: 0 });
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const m = /^-([folIOwWgD])(.*)$/.exec(a);
    if (!a.startsWith('-')) source = a;
    else if (!m) return no(`nasm: error: unrecognised option \`${a}'`);
    else if ('fol'.includes(m[1])) {
      const v = m[2] || (args[++i] ?? '');
      if (m[1] === 'o') out = v;
      else if (m[1] === 'l') list = v;
      else if (v !== 'bin') return no(/^(elf|elf32|elf64|elfx32|win32|win64|coff|obj|macho\w*|aout\w*|as86|dbg|ith|srec)$/.test(v) ? `nasm: fatal: the small nasm of this page only writes \`bin'` : `nasm: fatal: unrecognised output format \`${v}' - use -hf for a list`);
    } else if (m[1] === 'I' && !m[2]) i++;
  }
  if (!source) return no('nasm: fatal: no input file specified');
  const text = files.text(files.at(source, root));
  if (text === null) return no(`nasm: fatal: unable to open input file \`${source}' No such file or directory`);
  const from = files.parent(files.at(source, root));
  const built = assemble(text, source, (name) => files.text(files.at(name, from)) ?? files.text(files.at(name, root)));
  for (const n of built.notes) print(say(n));
  const count = (kind: string) => built.notes.filter((n) => n.kind === kind).length;
  const result = { built, errors: count('error'), warnings: count('warning') };
  if (!built.bytes) return { exit: 1, ...result };
  out ||= source.replace(/\.\w+$/, '');
  if (!files.write(files.at(out, root), built.bytes)) return print(`${source}: fatal: unable to open output file \`${out}'`), { exit: 1, ...result, errors: result.errors + 1 };
  if (list) files.write(files.at(list, root), built.listing);
  return { exit: 0, ...result };
}

/** Runs profiles one after the other. With `quiet` only what the tools say is printed. */
export function build(files: Files, p: Project, names: string[], print: Print, quiet = false, clock = () => performance.now()): Result {
  const out: Result = { ok: true, errors: 0, warnings: 0, built: null, reason: '' };
  files.folder(files.at('build', p.root));
  const ends: string[] = [];
  for (const name of names) {
    const one = p.profiles.find((x) => x.name === name)!;
    if (one.tool !== 'nasm') {
      out.ok = false;
      out.reason = `${one.tool} is not installed or not on PATH`;
      ends.push(`FAILED ${name}: ${out.reason}`);
      break;
    }
    if (!quiet) print(`\n==> ${name}: ${[one.tool, ...one.args].join(' ')}`);
    const from = clock();
    const r = nasm(files, p.root, one.args, print);
    const took = Math.max(1, Math.round(clock() - from));
    out.errors += r.errors;
    out.warnings += r.warnings;
    out.built = r.built ?? out.built;
    if (r.exit) {
      out.ok = false;
      out.reason = 'the build failed';
      ends.push(`FAILED ${name}: exit status ${r.exit} (${took}ms)`);
      break;
    }
    ends.push(`ok     ${name} (${took}ms)`);
  }
  if (!quiet) {
    const plural = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
    ends.forEach(print);
    print(`\nBuild ${out.ok ? 'succeeded' : 'failed'}: ${plural(out.errors, 'error')}, ${plural(out.warnings, 'warning')}.`);
  }
  return out;
}

// ---- looking into a sector -----------------------------------------------------------------------------

/** What `pyxforge inspect` prints about a raw image. */
export function inspect(data: Uint8Array, code = false): string {
  const out: string[] = [];
  const area = (from: number, to: number, how: string, label: string) => `  ${from.toString(16).padStart(3, '0')}-${(to - 1).toString(16).padStart(3, '0')} ${String(to - from).padStart(4)} B  ${how.padEnd(12)} ${label}`;
  const map: string[] = [];
  let used = data.length;
  if (data.length < 512) {
    out.push(`${data.length} bytes: shorter than a 512-byte sector, so a BIOS will not boot it.`);
    if (data.length) map.push(area(0, data.length, 'known', 'Image shorter than a sector'));
  } else {
    const signed = data[510] === 0x55 && data[511] === 0xaa;
    used = 510;
    while (used && !data[used - 1]) used--;
    out.push(signed ? `Boot sector: ${data.length} bytes, signature 55 aa at 510: a BIOS boots it.` : `${data.length} bytes, but no 55 aa signature at offset 510: a BIOS will not boot it.`);
    out.push(`Code and data use ${used} of the sector's 510 bytes; ${510 - used} are free.`);
    if (used) map.push(area(0, used, 'unclassified', 'Code and data'));
    if (used < 510) map.push(area(used, 510, 'known', `Zero padding (${510 - used} bytes free)`));
    map.push(area(510, 512, 'known', 'Boot signature'));
  }
  if (map.length) out.push('', 'Sector map (detected regions match a known layout; the bytes could match it by chance)', ...map);
  out.push('');
  if (data.length > 512) out.push(`The first sector of ${data.length} bytes:`);
  out.push(dump(data.subarray(0, 512)));
  if (code) {
    out.push('', 'Disassembly (16-bit, --arch i8086)');
    const end = Math.min(data.length, Math.max(used, 16));
    for (let i = 0; i < end; ) {
      const d = read((k) => data[i + k] ?? 0, ORG + i);
      const len = d && i + d.len <= end ? d.len : 1;
      out.push(`    ${(ORG + i).toString(16)}:  ${[...data.subarray(i, i + len)].map((b) => b.toString(16).padStart(2, '0')).join(' ').padEnd(20)}  ${d && len === d.len ? write(d) : '(bad)'}`);
      i += len;
    }
  }
  return out.join('\n');
}
