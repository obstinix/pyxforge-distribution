// The shell in the terminal of the home page: words, quotes, redirection, a handful of commands on the files
// in memory, and pyxforge. It only knows that there is something to print on; src/desk/terminal.ts is the
// terminal itself.
import type { Built } from './asm86';
import { decode, ORG, type Ins } from './emu86';
import { dump, HOME, type Files } from './files';
import type { Machine, Stop } from './machine';
import { build, FILE, inspect, order, project } from './project';

export type Kind = 'out' | 'err' | 'note';
/** What the shell needs of the terminal, and of the rest of the desk. */
export interface Around {
  /** Prints whole lines. */
  print(text: string, kind?: Kind): void;
  /** Prints as it comes, as a serial port does. */
  write(text: string): void;
  clear(): void;
  /** How many characters fit into a line. */
  columns(): number;
  /** Opens a file in the editor. */
  edit(path: string): void;
  /** What the released program printed, by the names of src/data/cli.json. */
  recorded(): Promise<Record<string, Run>>;
  /** A build has ended, well or not. */
  built(b: Built): void;
}
export interface Run {
  command: string;
  exit: number | null;
  out: string;
  err: string;
}

const COMMANDS = ['break', 'cat', 'cd', 'clear', 'continue', 'cp', 'echo', 'edit', 'help', 'hexdump', 'history', 'ls', 'mkdir', 'mv', 'pwd', 'pyxforge', 'regs', 'rm', 'step', 'touch'];
const PARTS = ['build', 'clean', 'doctor', 'help', 'info', 'inspect', 'open', 'run', 'toolchains', 'update', 'version'];
export const HELP = `pyxforge build           assemble the project
pyxforge run             boot it in the Machine window; Ctrl+C stops it
pyxforge run --debug     boot it paused at its first instruction
pyxforge help            what the program itself can do

edit <file>              open a file in the Editor
ls  cat  cd  pwd  echo  touch  mkdir  cp  mv  rm  clear  history

step [n]                 execute one instruction, or n
continue                 go on
break <label|address>    stop there; the same again takes it away
regs                     registers and flags
hexdump <file>           the bytes of a file

Tab completes, the arrow keys bring back what was typed, Escape leaves the terminal.`;

class Oops extends Error {
  constructor(text: string, readonly exit = 1) {
    super(text);
  }
}
const hex = (n: number, w = 4) => n.toString(16).padStart(w, '0');
/** Where a place of a program is in the machine: the BIOS puts a sector at 7c00, whatever its org says. */
const place = (b: Built, v: number) => v - b.org + ORG;

interface Piece {
  words: string[];
  /** > or >>, and the file. */
  to: [append: boolean, name: string] | null;
  /** What has to have happened before: && or ;. */
  after: '&&' | '||' | ';';
}

/** Cuts a line into commands. */
export function cut(line: string, status = 0): Piece[] {
  const out: Piece[] = [{ words: [], to: null, after: ';' }];
  let want = false; // the name of a file has to come
  for (let i = 0; i < line.length; ) {
    const now = out[out.length - 1];
    const sign = /^(&&|\|\||>>|[;>|<&])/.exec(line.slice(i))?.[0];
    if (/\s/.test(line[i])) i++;
    else if (line[i] === '#') break;
    else if (sign) {
      if (want || (!now.words.length && !sign.startsWith('>'))) throw new Oops(`syntax error near \`${sign}'`, 2);
      if (sign === '|') throw new Oops('this small shell has no pipes', 2);
      if (sign === '<' || sign === '&') throw new Oops(`this small shell does not know \`${sign}'`, 2);
      if (sign[0] === '>') (want = true), (now.to = [sign === '>>', '']);
      else out.push({ words: [], to: null, after: sign as Piece['after'] });
      i += sign.length;
    } else {
      let word = '';
      for (; i < line.length && !/[\s;>|<&]/.test(line[i]); i++) {
        const q = line[i];
        if (q === '"' || q === "'") {
          const end = line.indexOf(q, i + 1);
          if (end < 0) throw new Oops(`unexpected end of line while looking for \`${q}'`, 2);
          const text = line.slice(i + 1, end);
          word += q === '"' ? text.replace(/\$\?/g, String(status)) : text;
          i = end;
        } else if (q === '$' && line[i + 1] === '?') (word += status), i++;
        else if (q === '\\' && i + 1 < line.length && /[\s"'\\]/.test(line[i + 1])) word += line[++i];
        else word += q;
      }
      if (want) (now.to![1] = word), (want = false);
      else now.words.push(word);
    }
  }
  if (want) throw new Oops('syntax error near `newline\'', 2);
  if (!out[out.length - 1].words.length && out.length > 1) out.pop();
  return out;
}

export class Shell {
  cwd = HOME;
  status = 0;
  readonly history: string[] = [];
  /** What was booted last, and what was built last: they name the lines that addresses come from. */
  private booted: Built | null = null;
  private last: Built | null = null;
  /** How somebody named the breakpoints: so they are found again after the next build. */
  private marks = new Map<number, { label: string } | { file: string; line: number }>();
  private stopping: (() => void) | null = null;
  private told = false;

  constructor(private files: Files, private machine: Machine, private around: Around) {}

  get prompt(): string {
    return `${this.cwd === '/' ? '/' : this.cwd.slice(1)}> `;
  }

  /** Runs a line. What has to be waited for ends the promise. */
  async run(line: string): Promise<void> {
    if (!line.trim()) return;
    if (this.history[this.history.length - 1] !== line) this.history.push(line);
    try {
      for (const p of cut(line, this.status)) {
        if ((p.after === '&&' && this.status) || (p.after === '||' && !this.status)) continue;
        await this.one(p);
      }
    } catch (e) {
      if (!(e instanceof Oops)) throw e;
      this.status = e.exit;
      this.around.print(e.message, 'err');
    }
  }
  /** Ctrl+C. True when there was something to stop. */
  interrupt(): boolean {
    if (!this.stopping) return false;
    this.stopping();
    return true;
  }

  private async one({ words, to }: Piece): Promise<void> {
    const [name, ...args] = words;
    let held = '';
    const print = (text: string) => (to ? void (held += `${text}\n`) : this.around.print(text));
    this.status = 0;
    try {
      if (name) this.status = await this.command(name, args.flatMap((a) => this.glob(a)), print, !!to);
    } catch (e) {
      if (!(e instanceof Oops)) throw e;
      this.status = e.exit;
      this.around.print(e.message, 'err');
    }
    if (!to) return;
    const path = this.files.at(to[1], this.cwd);
    const was = to[0] ? this.files.read(path) : '';
    if (was !== null && typeof was !== 'string') throw new Oops(`${to[1]}: not a text file`);
    if (this.files.is(path) === 'folder') throw new Oops(`${to[1]}: is a directory`);
    if (!this.files.write(path, (was ?? '') + held)) throw new Oops(`${to[1]}: no such file or directory`);
  }

  /** The files that a word with a star stands for, or the word itself. */
  private glob(word: string): string[] {
    if (!word.includes('*')) return [word];
    const cutAt = word.lastIndexOf('/') + 1;
    const [folder, last] = [word.slice(0, cutAt), word.slice(cutAt)];
    if (folder.includes('*')) return [word];
    const fits = new RegExp(`^${last.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
    const all = this.files.list(this.files.at(folder || '.', this.cwd)).filter((f) => fits.test(f.name)).map((f) => folder + f.name);
    return all.length ? all : [word];
  }

  private command(name: string, args: string[], print: (text: string) => void, held: boolean): number | Promise<number> {
    const { files, around } = this;
    const at = (p: string) => files.at(p, this.cwd);
    const need = (n: number, how: string) => {
      if (args.length < n) throw new Oops(`usage: ${name} ${how}`, 2);
    };
    const file = (p: string) => {
      const c = files.read(at(p));
      if (c === null) throw new Oops(`${name}: ${p}: ${files.is(at(p)) ? 'is a directory' : 'no such file or directory'}`);
      return c;
    };
    const put = (p: string, c: string | Uint8Array) => {
      if (!files.write(at(p), c)) throw new Oops(`${name}: ${p}: ${files.is(at(p)) ? 'is a directory' : 'no such file or directory'}`);
    };
    switch (name) {
      case 'help':
        // Where two columns do not fit, what it does comes under the command.
        print(around.columns() < 66 ? HELP.replace(/^(\S.*?) {2,}(?=[a-z][a-z]+ [a-z]|go on)/gm, '$1\n  ') : HELP);
        return 0;
      case 'pwd': print(this.cwd); return 0;
      case 'clear': case 'cls': around.clear(); return 0;
      case 'history': print(this.history.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`).join('\n')); return 0;
      case 'echo': {
        const plain = args[0] === '-n';
        print((plain ? args.slice(1) : args).join(' '));
        return 0;
      }
      case 'cd': {
        const to = at(args[0] ?? HOME);
        if (files.is(to) !== 'folder') throw new Oops(`cd: ${args[0]}: ${files.is(to) ? 'not a directory' : 'no such file or directory'}`);
        this.cwd = to;
        return 0;
      }
      case 'ls': case 'dir': {
        const long = args.some((a) => /^-\w*l/.test(a));
        const names = args.filter((a) => !a.startsWith('-'));
        const row = (n: string, folder: boolean, size: number) => (long ? `${String(folder ? '' : size).padStart(7)}  ${n}${folder ? '/' : ''}` : `${n}${folder ? '/' : ''}`);
        const rows = names.filter((n) => files.is(at(n)) === 'file').map((n) => row(n, false, files.bytes(at(n))!.length));
        for (const n of names) if (!files.is(at(n))) around.print(`ls: ${n}: no such file or directory`, 'err');
        const folders = names.length ? names.filter((n) => files.is(at(n)) === 'folder') : ['.'];
        for (const f of folders) {
          if (names.length > 1) rows.push(`${f}:`);
          rows.push(...files.list(at(f)).map((e) => row(e.name, e.folder, e.size)));
        }
        if (rows.length) print(rows.join(long || held ? '\n' : '  '));
        return names.every((n) => files.is(at(n))) ? 0 : 1;
      }
      case 'cat': case 'type':
        need(1, '<file>');
        for (const a of args) {
          const c = file(a);
          if (typeof c !== 'string') throw new Oops(`${name}: ${a} is not a text. Try hexdump ${a}`);
          print(c.replace(/\n$/, ''));
        }
        return 0;
      case 'hexdump': case 'xxd':
        need(1, '<file>');
        file(args[args.length - 1]);
        print(dump(files.bytes(at(args[args.length - 1]))!, true, around.columns() < 78 ? 8 : 16));
        return 0;
      case 'touch':
        need(1, '<file>');
        for (const a of args) if (!files.is(at(a))) put(a, '');
        return 0;
      case 'mkdir':
        need(1, '<folder>');
        for (const a of args.filter((x) => x !== '-p')) if (!files.folder(at(a))) throw new Oops(`mkdir: ${a}: ${files.is(at(a)) ? 'exists already' : 'no such file or directory'}`);
        return 0;
      case 'rm': case 'del': {
        const deep = args.some((a) => /^-\w*r/i.test(a));
        const quiet = args.some((a) => /^-\w*f/.test(a));
        const names = args.filter((a) => !a.startsWith('-'));
        if (!names.length) throw new Oops('usage: rm [-r] <file>', 2);
        for (const a of names) {
          const is = files.is(at(a));
          if (!is && !quiet) throw new Oops(`rm: ${a}: no such file or directory`);
          if (is === 'folder' && !deep) throw new Oops(`rm: ${a}: is a directory (rm -r)`);
          if (is === 'folder' && (`${this.cwd}/`.startsWith(`${at(a)}/`) || at(a) === '/' || at(a) === HOME)) throw new Oops(`rm: ${a}: you are in it, or need it`);
          files.remove(at(a));
        }
        return 0;
      }
      case 'cp': case 'mv': case 'copy': case 'move': {
        need(2, '<from> <to>');
        const [from, to] = args;
        const c = file(from);
        const target = files.is(at(to)) === 'folder' ? `${to.replace(/\/$/, '')}/${from.slice(from.lastIndexOf('/') + 1)}` : to;
        if (at(target) === at(from)) return 0;
        put(target, c);
        if (name[0] === 'm') files.remove(at(from));
        return 0;
      }
      case 'edit': case 'code': case 'vi': case 'vim': case 'nano': {
        need(1, '<file>');
        if (files.is(at(args[0])) === 'folder') throw new Oops(`${name}: ${args[0]}: is a directory`);
        if (!files.is(at(args[0]))) put(args[0], '');
        if (typeof file(args[0]) !== 'string') throw new Oops(`${name}: ${args[0]} is not a text`);
        around.edit(at(args[0]));
        return 0;
      }
      case 'regs': return this.regs(print);
      case 'step': case 'si': return this.steps(args, print);
      case 'continue': case 'c': return this.go();
      case 'break': case 'b': return this.stopAt(args, print);
      case 'pyxforge': case './pyxforge': case 'pyxforge.com': case 'pyxforge.exe': return this.pyxforge(args, print);
      case 'exit': case 'logout': throw new Oops('There is no other shell behind this one.');
      default: throw new Oops(`${name}: command not found`, 127);
    }
  }

  // ---- pyxforge --------------------------------------------------------------------------------------

  private async pyxforge(args: string[], print: (text: string) => void): Promise<number> {
    const { files, around } = this;
    const [what, ...all] = args;
    const err = (text: string) => around.print(text, 'err');
    const flags = all.filter((a) => a.startsWith('-') && a !== '-C');
    const inside = all.indexOf('-C');
    const cwd = inside < 0 ? this.cwd : files.at(all[inside + 1] ?? '.', this.cwd);
    const names = all.filter((a, i) => !a.startsWith('-') && !(inside >= 0 && i === inside + 1));
    if (!what) {
      around.print('Without a command it opens its own window, which this page does not have. Try pyxforge help.', 'note');
      return 0;
    }
    const changed = ['boot.asm', FILE].some((f) => !this.same(f));
    if ((what === 'build' && !flags.includes('--json')) || what === 'run') {
      const known = what === 'build' ? ['--list'] : ['--debug', '--no-build'];
      const strange = flags.find((f) => !known.includes(f.replace(/^-(?=\w{2})/, '--')));
      if (strange) return err(`flag provided but not defined: ${strange.replace(/^--/, '-')}\nRun 'pyxforge help ${what}' for usage.`), 2;
      const p = project(files, cwd);
      if (typeof p === 'string') return err(`pyxforge ${what}: ${p}`), 1;
      for (const w of p.warnings) err(`pyxforge ${what}: warning: ${w}`);
      if (what === 'build' && flags.length) {
        const ends = p.profiles.filter((x) => !p.profiles.some((y) => y.needs.includes(x.name)));
        print(p.profiles.map((x) => [`${x.name.padEnd(16)} ${x.tool}`, x.needs.length ? `(after ${x.needs.join(', ')})` : '', ends.includes(x) ? '[default]' : '', x.description].filter(Boolean).join('  ')).join('\n'));
        return 0;
      }
      if (what === 'build') {
        const list = order(p, names);
        if (typeof list === 'string') return err(`pyxforge build: ${list}`), 2;
        print(`Building ${p.name}: ${list.join(', ')}`);
        const r = build(files, p, list, print);
        if (r.built) this.take(r.built);
        return r.ok ? 0 : 1;
      }
      if (names.length) return err('Usage: pyxforge run [--debug] [--no-build] [-C folder]'), 2;
      if (!p.qemu) return err(`pyxforge run: ${FILE} has no [qemu] table saying what to boot`), 1;
      if (!flags.includes('--no-build') && p.profiles.length) {
        const list = order(p, []);
        if (typeof list === 'string') return err(`pyxforge run: ${list}`), 1;
        const r = build(files, p, list, print, true);
        if (r.built) this.take(r.built);
        if (!r.ok) return err(`pyxforge run: ${r.reason}; not booting`), 1;
      }
      const image = files.bytes(files.at(p.qemu.image, p.root));
      if (!image) return err(`pyxforge run: ${p.qemu.image} does not exist: build the project first`), 1;
      this.machine.load(image);
      this.machine.boot();
      // Lines are only named when the image is what was assembled.
      const b = this.last?.bytes;
      this.booted = b && b.length === image.length && b.every((x, i) => x === image[i]) ? this.last : null;
      if (flags.includes('--debug')) {
        around.print(`Paused at the first instruction. Go on with step or continue; regs shows the registers.`, 'note');
        this.where('next', this.machine.next, (t) => around.print(t));
        return 0;
      }
      around.print(`Booting ${p.qemu.image} in the small machine of this page; PyxForge starts QEMU here. Ctrl+C stops it.`, 'note');
      return this.go(true);
    }
    if (what === 'inspect') {
      const [name] = names;
      if (names.length !== 1) return err('pyxforge inspect: name one file, such as build/boot.bin'), 2;
      const data = files.bytes(files.at(name, this.cwd));
      if (!data) return err(`pyxforge inspect: open ${name}: ${files.is(files.at(name, this.cwd)) ? 'is a directory' : 'no such file or directory'}`), 1;
      if (!flags.includes('--json')) {
        print(inspect(data, flags.includes('--disasm')));
        return 0;
      }
    }
    if (what === 'open') {
      around.print('It opens the window of the app, which this page does not have.', 'note');
      return 0;
    }
    // Everything else is what the released program printed for this project.
    const command = ['pyxforge', ...args].join(' ').replace(/^pyxforge (--help|-h)$/, 'pyxforge help').replace(/^pyxforge (--version|-v)$/, 'pyxforge version');
    const run = Object.values(await around.recorded().catch(() => ({}) as Record<string, Run>)).find((r) => r.command === command && r.exit !== null);
    const own = /^pyxforge (info|build|inspect)/.test(command);
    if (run && !(own && changed)) {
      if (run.out) print(run.out.replace(/\n$/, ''));
      if (run.err) err(run.err.replace(/\n$/, ''));
      if (!this.told) around.print('(recorded: this is what the released program printed on Windows)', 'note');
      this.told = true;
      return run.exit!;
    }
    if (!PARTS.includes(what)) {
      const path = files.at(what, this.cwd);
      if (what.startsWith('-')) return err(`pyxforge: unknown option ${what}\nRun 'pyxforge help' for usage.`), 2;
      if (files.is(path)) return around.print('It opens the window of the app, which this page does not have.', 'note'), 0;
      return err(`pyxforge: ${path}: no such folder\nTo run a command instead, see 'pyxforge help'.`), 2;
    }
    around.print(own ? 'This page has that answer only for the project as it was.' : `This page has no recording of \`${command}'. The documentation says what it does: docs/cli.`, 'note');
    return 1;
  }
  /** Whether a file is still what it was at the beginning. */
  private first = new Map<string, string | null>();
  private same(name: string): boolean {
    return this.files.text(this.files.at(name, HOME)) === this.first.get(name);
  }
  /** Remembers the project as it is now: recorded answers are about this. */
  remember(): this {
    for (const f of ['boot.asm', FILE]) this.first.set(f, this.files.text(this.files.at(f, HOME)));
    return this;
  }

  // ---- the machine -----------------------------------------------------------------------------------

  /** The line that an address of the machine comes from. */
  private from(b: Built | null, at: number): { file: string; line: number; at: number } | null {
    const l = b?.lines.find((x) => at >= place(b, x.at) && at < place(b, x.at) + x.len);
    return b && l ? { file: l.file, line: l.line, at: place(b, l.at) } : null;
  }
  line(at: number): { file: string; line: number } | null {
    return this.from(this.booted, at);
  }
  /** The lines at which the machine is to stop. */
  stops(): { file: string; line: number }[] {
    return [...this.machine.breaks].flatMap((at) => this.from(this.last, at) ?? []);
  }
  /** Somebody points at a line of the source: the machine is to stop there, or not any more. A line without
      code stands for the next one that has some. */
  toggle(file: string, line: number): void {
    const l = this.find(file, line);
    if (l) this.mark(l.at, { file, line: l.line });
  }
  private find(file: string, line: number): { line: number; at: number } | null {
    const b = this.last;
    const [l] = (b?.lines ?? []).filter((x) => x.file === file && x.line >= line && x.len > 0).sort((x, y) => x.line - y.line);
    return b && l ? { line: l.line, at: place(b, l.at) } : null;
  }
  /** Sets a breakpoint, or takes it away. */
  private mark(at: number, how?: { label: string } | { file: string; line: number }): boolean {
    const { breaks } = this.machine;
    const is = !breaks.delete(at);
    if (is) breaks.add(at);
    if (is && how) this.marks.set(at, how);
    else this.marks.delete(at);
    this.machine.changed();
    return is;
  }
  /** Something was built: the breakpoints go where their labels and lines are now. */
  private take(b: Built): void {
    if (b.bytes) {
      this.last = b;
      const all = [...this.machine.breaks].map((at) => [at, this.marks.get(at)] as const);
      this.machine.breaks.clear();
      this.marks.clear();
      for (const [at, how] of all) {
        const v = how && ('label' in how ? b.symbols.get(how.label) : this.find(how.file, how.line)?.at);
        const to = !how ? this.begin(at) : v !== undefined && 'label' in how ? place(b, v) : v;
        if (to !== undefined && !this.machine.breaks.has(to)) this.mark(to, how);
      }
    }
    this.around.built(b);
  }
  /** Where the instruction begins that an address is in the middle of. */
  private begin(at: number): number {
    const l = this.from(this.last, at);
    const bytes = this.last?.bytes;
    if (!l || !bytes) return at;
    let i = l.at;
    for (let n = i; n <= at; n += decode(bytes, n - ORG, n).len) i = n;
    return i;
  }
  private where(what: string, i: Ins, print: (text: string) => void): void {
    const l = this.line(i.at);
    print(`${what.padEnd(4)}  ${i.text.padEnd(24)}${l ? `${l.file}:${l.line}` : ''}`.trimEnd());
  }

  private go(fresh = false): Promise<number> {
    const { machine, around } = this;
    if (!fresh && machine.state !== 'paused' && machine.state !== 'stopped') throw new Oops(this.idle('continue'));
    if (fresh && machine.breaks.has(ORG)) return Promise.resolve(this.stopped('break'));
    return new Promise((done) => {
      this.stopping = () => machine.stop();
      machine.run(
        (text) => around.write(text),
        (why) => {
          this.stopping = null;
          done(this.stopped(why));
        },
      );
    });
  }
  private idle(name: string): string {
    const { state } = this.machine;
    return `${name}: ${state === 'halted' ? 'the machine has halted' : state === 'fault' ? 'the machine cannot go on' : state === 'refused' ? 'the BIOS found nothing to boot' : 'no machine is running'}. pyxforge run --debug starts one, paused.`;
  }
  private stopped(why: Stop): number {
    const { machine, around } = this;
    if (why === 'halted') around.print('The machine has halted.', 'note');
    else if (why === 'stopped') around.print('Machine stopped.', 'note');
    else if (why === 'refused') return around.print('The BIOS did not boot it: a boot sector ends in 55 aa at offset 510.', 'err'), 1;
    else if (why === 'fault') {
      const { next } = machine;
      const l = this.line(next.at);
      around.print(`The small machine of this page cannot go on at ${hex(next.at)}${l ? `, ${l.file}:${l.line}` : ''}: ${machine.cpu.fault}`, 'err');
      return 1;
    } else {
      around.print(`Stopped at ${hex(machine.next.at)}.`, 'note');
      this.where('next', machine.next, (t) => around.print(t));
    }
    return 0;
  }

  private regs(print: (text: string) => void): number {
    const { cpu, state, next } = this.machine;
    if (state === 'off' || state === 'refused') throw new Oops(this.idle('regs'));
    const row = (...names: ('ax' | 'bx' | 'cx' | 'dx' | 'si' | 'di' | 'bp' | 'sp' | 'cs' | 'ds' | 'es' | 'ss')[]) => names.map((n) => `${n} ${hex(cpu[n])}`).join('  ');
    const flags = (['cf', 'pf', 'af', 'zf', 'sf', 'df', 'of'] as const).filter((f) => cpu[f]) as string[];
    if (cpu.intr) flags.push('if');
    print([row('ax', 'bx', 'cx', 'dx'), row('si', 'di', 'bp', 'sp'), row('cs', 'ds', 'es', 'ss'), `ip ${hex(cpu.ip)}  flags ${flags.join(' ') || 'none'}`].join('\n'));
    this.where('next', next, print);
    return 0;
  }

  private steps(args: string[], print: (text: string) => void): number {
    const n = args.length ? Number(args[0]) : 1;
    if (!Number.isInteger(n) || n < 1) throw new Oops('usage: step [how many]', 2);
    const { machine, around } = this;
    const names = ['ax', 'bx', 'cx', 'dx', 'si', 'di', 'bp', 'sp', 'ds', 'es', 'ss'] as const;
    for (let k = 0; k < Math.min(n, 1000); k++) {
      const was = { ...machine.cpu };
      let sent = '';
      const i = machine.step((t) => (sent += t));
      if (!i) {
        if (k) break;
        throw new Oops(this.idle('step'));
      }
      const { cpu } = machine;
      this.where(hex(i.at), i, print);
      const now = names.filter((r) => cpu[r] !== was[r]).map((r) => `${r} ${hex(cpu[r])}`);
      if (cpu.screen !== was.screen) now.push(`the screen shows ${JSON.stringify(cpu.screen.slice(was.screen.length))}`);
      if (sent) now.push(`COM1 got ${JSON.stringify(sent)}`);
      if (now.length) print(`      ${now.join('  ')}`);
      if (cpu.asks) return around.print('It waits for a key: go on with continue, and type into the Machine window.', 'note'), 0;
      if (cpu.fault) return this.stopped('fault');
      if (machine.state === 'halted') return this.stopped('halted');
    }
    this.where('next', machine.next, print);
    return 0;
  }

  private stopAt(args: string[], print: (text: string) => void): number {
    const { breaks } = this.machine;
    const { last } = this;
    const symbols = last?.symbols;
    if (!args.length) {
      print(breaks.size ? [...breaks].sort((a, b) => a - b).map((b) => `${hex(b)}${this.named(b)}`).join('\n') : 'No breakpoints. break <label or address> sets one.');
      return 0;
    }
    for (const a of args) {
      const label = symbols?.has(a) ? a : [...(symbols?.keys() ?? [])].find((n) => n.endsWith(a) && a[0] === '.');
      const said = label ? place(last!, symbols!.get(label)!) : (/^(0x[0-9a-f]+|[0-9][0-9a-f]*h?|[0-9a-f]{4})$/i.test(a) ? parseInt(a.replace(/^0x|h$/gi, ''), 16) : NaN);
      if (Number.isNaN(said) || said > 0xffff || said < 0) throw new Oops(`break: ${a}: no such label${symbols ? '' : ' yet: pyxforge build first'}`);
      // In the middle of an instruction it would never stop.
      const at = this.begin(said);
      print(`${this.mark(at, label ? { label } : undefined) ? 'Stops' : 'No longer stops'} at ${hex(at)}${this.named(at)}${at === said ? '' : `  (${hex(said)} is in the middle of it)`}`);
    }
    return 0;
  }
  private named(at: number): string {
    const b = this.last;
    const name = [...(b?.symbols ?? [])].find(([, v]) => place(b!, v) === at)?.[0];
    const l = this.from(b, at);
    return `${name ? `  ${name}` : ''}${l ? `  ${l.file}:${l.line}` : ''}`;
  }

  // ---- completion ------------------------------------------------------------------------------------

  /** What can stand where the cursor is: the place where that word begins, and the words. */
  complete(line: string, at: number): { from: number; all: string[] } {
    const before = line.slice(0, at);
    const word = /[^\s;&|<>]*$/.exec(before)![0];
    const from = at - word.length;
    const done = /[^;&|]*$/.exec(before.slice(0, from))![0].trim().split(/\s+/).filter(Boolean);
    const begin = (all: string[]) => ({ from, all: all.filter((a) => a.startsWith(word)).sort() });
    if (!done.length && !/[<>]\s*$/.test(before.slice(0, from))) return begin(COMMANDS.map((c) => `${c} `));
    if (done[0] === 'pyxforge' && done.length === 1) return begin(PARTS.map((c) => `${c} `));
    if (done[0] === 'pyxforge' && done[1] === 'help') return begin(PARTS);
    if (word.startsWith('-') && done[0] === 'pyxforge') return begin({ build: ['--list ', '--json '], run: ['--debug ', '--no-build '], inspect: ['--disasm ', '--json '] }[done[1]] ?? []);
    if (done[0] === 'break' || done[0] === 'b') return begin([...(this.last?.symbols.keys() ?? [])].map((s) => `${s} `));
    const cutAt = word.lastIndexOf('/') + 1;
    const folder = word.slice(0, cutAt);
    return begin(this.files.list(this.files.at(folder || '.', this.cwd)).filter((e) => done[0] !== 'cd' || e.folder).map((e) => `${folder}${e.name}${e.folder ? '/' : ' '}`));
  }
}
