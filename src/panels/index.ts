// Brings the working panels to life. Each is complete HTML before this runs: the first state of the
// machine, the listing, all 512 bytes, and one recorded session in the terminal.
import cliUrl from '../data/cli.json?url';
import { $, $$, calm, say } from '../ui/env';
import { machine, ORG, type Moment } from './machine';

const hex = (n: number, w = 4) => n.toString(16).padStart(w, '0');

// ---- boot.asm --------------------------------------------------------------------------------
function editor(root: HTMLElement): void {
  const lines = new Map($$('[data-at]', root).map((l) => [Number(l.dataset.at), l]));
  const code = $('.lines', root)!;
  let on: HTMLElement | null = null;
  machine.listen((m) => {
    on?.classList.remove('is-now');
    on?.removeAttribute('aria-current');
    on = m.cpu.halted ? (lines.get(m.cpu.ip) ?? null) : (lines.get(m.next.at) ?? null);
    if (!on) return;
    on.classList.add('is-now');
    on.setAttribute('aria-current', 'step');
    const top = on.offsetTop - code.clientHeight / 2;
    if (Math.abs(top - code.scrollTop) > code.clientHeight / 3) code.scrollTo({ top, behavior: calm() || m.running ? 'instant' : 'smooth' });
  });
  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-break]');
    if (!b) return;
    const set = machine.toggleBreak(Number(b.dataset.break));
    b.setAttribute('aria-pressed', String(set));
    say(set ? `Breakpoint at line ${b.textContent}.` : `Breakpoint at line ${b.textContent} removed.`);
  });
  const tabs = $$('[role="tab"]', root);
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(i));
    t.addEventListener('keydown', (e) => {
      const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!by) return;
      e.preventDefault();
      pick((i + by + tabs.length) % tabs.length);
      tabs[(i + by + tabs.length) % tabs.length].focus();
    });
  });
  const pick = (i: number) =>
    tabs.forEach((t, k) => {
      t.setAttribute('aria-selected', String(k === i));
      t.tabIndex = k === i ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')!)!.hidden = k !== i;
    });
}

// ---- registers -------------------------------------------------------------------------------
function debuggerPanel(root: HTMLElement): void {
  const reg = new Map($$('[data-reg]', root).map((r) => [r.dataset.reg!, r]));
  const now = $('[data-now]', root)!;
  const state = $('[data-state]', root)!;
  const goBtn = $<HTMLButtonElement>('[data-go]', root)!;
  const flash = (el: HTMLElement, changed: boolean) => el.classList.toggle('is-changed', changed);
  machine.listen((m: Moment) => {
    const { cpu, was } = m;
    for (const k of ['ax', 'bx', 'cx', 'dx', 'si', 'di', 'sp', 'bp', 'ip', 'cs', 'ds', 'es', 'ss'] as const) {
      const el = reg.get(k)!;
      el.querySelector('dd')!.textContent = hex(cpu[k]);
      flash(el, !!was && was[k] !== cpu[k]);
    }
    for (const [k, v] of [['zf', cpu.zf], ['sf', cpu.sf], ['if', cpu.intr]] as const) {
      const el = reg.get(k)!;
      el.querySelector('dd')!.textContent = v ? '1' : '0';
      const old = was && { zf: was.zf, sf: was.sf, if: was.intr }[k];
      flash(el, old !== null && old !== v);
    }
    now.textContent = m.next.text;
    const paused = m.running ? 'Running' : cpu.halted ? `Halted after ${cpu.steps} instructions` : cpu.steps ? `Paused at ${hex(cpu.ip)}, ${cpu.steps} ${cpu.steps === 1 ? 'instruction' : 'instructions'} run` : `Paused at ${hex(ORG)}, before the first instruction`;
    state.textContent = paused;
    goBtn.querySelector('[data-label]')!.textContent = m.running ? 'Pause' : cpu.halted ? 'Run again' : 'Run';
  });
  root.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-step], [data-go], [data-reset]');
    if (!t) return;
    if (t.hasAttribute('data-step')) machine.step();
    else if (t.hasAttribute('data-reset')) machine.reset();
    else machine.go(calm());
    if (!machine.now.running) say(`${state.textContent}. Next: ${now.textContent}. AX ${hex(machine.now.cpu.ax)}, SI ${hex(machine.now.cpu.si)}.`);
  });
}

// ---- boot.bin --------------------------------------------------------------------------------
function sector(root: HTMLElement): void {
  const cells = $$('[data-i]', root);
  const what = $('[data-what]', root)!;
  const grid = $('.hex', root)!;
  const info: [string, number, number, number | null][] = JSON.parse($('script[type="application/json"]', root)!.textContent!);
  let at = 0;
  const show = (i: number, focus = false) => {
    cells[at].tabIndex = -1;
    at = i;
    const c = cells[i];
    c.tabIndex = 0;
    if (focus) c.focus();
    const v = parseInt(c.textContent!, 16);
    const span = info.find(([, from, n]) => i >= from && i < from + n)!;
    cells.forEach((x, k) => x.classList.toggle('is-same', k >= span[1] && k < span[1] + span[2] && span[2] < 100));
    what.textContent = `${hex(i, 3)}  ${hex(v, 2)}  ${v}  ${v > 31 && v < 127 ? `'${String.fromCharCode(v)}'` : '·'}   ${span[0]}${span[3] ? `, line ${span[3]}` : ''}`;
  };
  grid.addEventListener('pointerover', (e) => {
    const c = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (c) show(Number(c.dataset.i));
  });
  grid.addEventListener('focusin', (e) => {
    const c = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (c && Number(c.dataset.i) !== at) show(Number(c.dataset.i));
  });
  grid.addEventListener('click', (e) => {
    const c = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (c) show(Number(c.dataset.i), true);
  });
  grid.addEventListener('keydown', (e) => {
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 16, ArrowUp: -16, Home: -(at % 16), End: 15 - (at % 16), PageDown: 128, PageUp: -128 }[e.key];
    if (by === undefined) return;
    e.preventDefault();
    show(Math.min(511, Math.max(0, at + by)), true);
  });
  machine.listen((m) => cells.forEach((c, i) => c.classList.toggle('is-now', i >= m.next.at - ORG && i < m.next.at - ORG + m.next.len)));
}

// ---- the machine's screen and serial port ----------------------------------------------------
function screen(root: HTMLElement): void {
  const [vga, com, idle] = [$('[data-vga]', root)!, $('[data-com]', root)!, $('[data-idle]', root)!];
  machine.listen(({ cpu }) => {
    vga.textContent = cpu.screen.replace(/\r/g, '');
    com.textContent = cpu.serial.replace(/\r/g, '');
    root.classList.toggle('is-halted', cpu.halted);
    root.classList.toggle('is-blank', !cpu.screen);
    idle.textContent = cpu.steps ? 'Nothing printed yet' : 'Not started. Boot it, or step.';
  });
}

// ---- pyxforge build --------------------------------------------------------------------------
interface Run {
  command: string;
  exit: number | null;
  out: string;
  err: string;
}
let runs: Promise<Record<string, Run>> | null = null;
const recorded = () => (runs ??= fetch(cliUrl).then(async (r) => ((await r.json()) as { runs: Record<string, Run> }).runs));

const wait = (ms: number) => new Promise((r) => setTimeout(r, calm() ? 0 : ms));

function build(root: HTMLElement): void {
  const log = $('[data-log]', root)!;
  const state = $('[data-state]', root)!;
  root.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-build]');
    if (!b || b.getAttribute('aria-busy') === 'true') return;
    b.setAttribute('aria-busy', 'true');
    const r = (await recorded())[b.dataset.build!];
    log.textContent = '';
    state.textContent = 'Building';
    for (const line of r.out.trimEnd().split('\n')) {
      const p = document.createElement('span');
      p.textContent = `${line}\n`;
      p.className = /error|FAILED|failed/.test(line) ? 't-bad' : /warning/.test(line) && !/0 warnings/.test(line) ? 't-warn' : /^ok|succeeded/.test(line) ? 't-ok' : '';
      log.append(p);
      log.scrollTop = log.scrollHeight;
      await wait(line.startsWith('==>') ? 180 : 45);
    }
    state.textContent = r.exit ? `Failed, exit status ${r.exit}` : 'Succeeded, exit status 0';
    say(state.textContent);
    b.setAttribute('aria-busy', 'false');
    if (!r.exit) machine.reset();
  });
}

// ---- the terminal ----------------------------------------------------------------------------
const FILES = 'README.md  boot.asm  build/  pyxforge.toml';
const DEMO = 'demo: ';

function terminal(root: HTMLElement): void {
  const log = $('.term-log', root)!;
  const input = $<HTMLInputElement>('input', root)!;
  const past: string[] = [];
  let back = 0;
  const add = (text: string, cls = '') => {
    const s = document.createElement('span');
    s.className = cls;
    s.textContent = text.endsWith('\n') || !text ? text : `${text}\n`;
    log.append(s);
  };
  const texts = JSON.parse($('script[type="application/json"]', root)!.textContent!) as Record<string, string>;
  const answer = async (line: string): Promise<number | null> => {
    const words = line.trim().split(/\s+/);
    const all = await recorded();
    const play = (id: string) => {
      const r = all[id];
      if (r.out) add(r.out.trimEnd());
      if (r.err) add(r.err.trimEnd(), 't-dim');
      return r.exit;
    };
    const [cmd, ...rest] = words;
    if (cmd === 'clear' || cmd === 'cls') {
      log.textContent = '';
      return null;
    }
    if (cmd === 'ls' || cmd === 'dir') return add(FILES), 0;
    if (cmd === 'cat' || cmd === 'type') {
      const t = texts[rest[0] ?? ''];
      add(t ?? `${DEMO}cat shows ${Object.keys(texts).join(' and ')}.`, t ? '' : 't-dim');
      return t ? 0 : 1;
    }
    if (cmd !== 'pyxforge' && cmd !== 'pyxforge.com') {
      add(`${DEMO}this terminal knows pyxforge, ls, cat and clear. Try pyxforge help.`, 't-dim');
      return 127;
    }
    // Every answer is one the released program gave to exactly this command.
    const asked = `pyxforge ${rest.join(' ').replaceAll('\\', '/')}`.trim();
    const exact = Object.entries(all).find(([id, r]) => r.command === asked && !/^(hello|broken|no-project|run-no-qemu|unknown)/.test(id));
    if (exact) return play(exact[0]);
    if (!rest.length || rest[0] === 'open') return add(`${DEMO}this would open the desktop app on the folder.`, 't-dim'), 0;
    if (rest[0] === '--version') return play('version');
    if (['--help', '-h'].includes(rest[0])) return play('help');
    if (['build', 'inspect', 'info', 'doctor', 'toolchains', 'clean', 'version', 'update', 'run'].includes(rest[0])) {
      add(`${DEMO}that form was not recorded. This is its help:`, 't-dim');
      return play(`help-${rest[0]}`);
    }
    add(all[rest[0].startsWith('-') ? 'unknown-option' : 'unknown'].err.replaceAll(rest[0].startsWith('-') ? '--frob' : 'frobnicate', rest[0]).trimEnd());
    return 2;
  };
  const submit = async (line: string) => {
    if (!line.trim()) return;
    past.push(line);
    back = past.length;
    input.value = '';
    add(`${root.dataset.prompt}${line}`, 't-in');
    const code = await answer(line).catch(() => (add(`${DEMO}the recorded answers could not be loaded.`, 't-dim'), 1));
    if (code) add(`exit ${code}`, 't-bad');
    log.scrollTop = log.scrollHeight;
  };
  $('form', root)!.addEventListener('submit', (e) => {
    e.preventDefault();
    void submit(input.value);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    back = Math.min(past.length, Math.max(0, back + (e.key === 'ArrowUp' ? -1 : 1)));
    input.value = past[back] ?? '';
  });
  input.addEventListener('focus', () => void recorded(), { once: true });
  log.addEventListener('click', () => !String(getSelection()) && input.focus({ preventScroll: true }));
  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-type]');
    if (b) void submit(b.dataset.type!);
  });
}

export function mountPanels(): void {
  const kinds: Record<string, (r: HTMLElement) => void> = { editor, debugger: debuggerPanel, sector, machine: screen, build, terminal };
  for (const p of $$('[data-kind]')) kinds[p.dataset.kind!]?.(p);
  // A step seen once explains the set: from here every panel shows the same machine.
  $$('[data-act="step"]').forEach((b) => b.addEventListener('click', () => machine.step()));
  $$('[data-act="boot"]').forEach((b) =>
    b.addEventListener('click', () => {
      machine.reset();
      machine.go(calm());
      const p = $('[data-kind="machine"]')!;
      const r = p.getBoundingClientRect();
      if (r.top < 60 || r.bottom > innerHeight) p.scrollIntoView({ block: 'center', behavior: calm() ? 'instant' : 'smooth' });
    }),
  );
}
