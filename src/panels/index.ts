// Brings the working panels to life. Each is complete HTML before this runs: the first state of the
// machine, the listing, all 512 bytes, and one recorded session in the terminal.
import cliUrl from '../data/cli.json?url';
import { $, $$, calm, say, theme } from '../ui/env';
import { BOOT_BIN } from './bootbin';
import { machine, ORG, type Moment } from './machine';
import { BIOS, vga } from './vga';

const hex = (n: number, w = 4) => n.toString(16).padStart(w, '0');

// ---- boot.asm --------------------------------------------------------------------------------
function editor(root: HTMLElement): void {
  // The same address is a line of the source and a line of the disassembly.
  let all = $$('[data-at]', root);
  // The listing follows the bytes: when some are typed over it is read again from them.
  const dis = $('#file-dis ol', root)!;
  const row = dis.firstElementChild!;
  let version = 0;
  const relist = () => {
    dis.replaceChildren(
      ...machine.listing().map((i) => {
        const li = row.cloneNode(true) as HTMLElement;
        li.dataset.at = String(i.at);
        li.classList.remove('is-now');
        const b = li.querySelector<HTMLElement>('[data-break]')!;
        b.dataset.break = String(i.at);
        b.textContent = hex(i.at);
        b.setAttribute('aria-pressed', String(machine.breaks.has(i.at)));
        const code = li.querySelector('code')!;
        code.firstElementChild!.textContent = i.bytes.map((x) => hex(x, 2)).join(' ').padEnd(11);
        code.lastChild!.textContent = i.text;
        return li;
      }),
    );
    all = $$('[data-at]', root);
  };
  const follow = (m: Moment) => {
    if (m.version !== version) {
      version = m.version;
      relist();
      $('[data-stale]', root)!.hidden = !machine.typed.size;
    }
    const at = m.cpu.halted ? m.cpu.ip : m.next.at;
    for (const l of all) {
      const on = Number(l.dataset.at) === at;
      l.classList.toggle('is-now', on);
      if (on) l.setAttribute('aria-current', 'step');
      else l.removeAttribute('aria-current');
      const code = l.closest<HTMLElement>('.lines')!;
      if (!on || code.hidden) continue;
      const top = l.offsetTop - code.clientHeight / 2;
      if (Math.abs(top - code.scrollTop) > code.clientHeight / 3) code.scrollTo({ top, behavior: calm() || m.running ? 'instant' : 'smooth' });
    }
  };
  machine.listen(follow);
  // Pulled off the page it has another size: the line it is at stays in sight.
  new ResizeObserver(() => follow(machine.now)).observe($('.lines', root)!.parentElement!);
  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-break]');
    if (!b) return;
    const set = machine.toggleBreak(Number(b.dataset.break));
    $$(`[data-break="${b.dataset.break}"]`, root).forEach((x) => x.setAttribute('aria-pressed', String(set)));
    say(set ? `Breakpoint at ${b.textContent}.` : `Breakpoint at ${b.textContent} removed.`);
  });
  const tabs = $$('[role="tab"]', root);
  const face = () => pick(theme() === 'binary' ? tabs.length - 1 : 0);
  document.addEventListener('themechange', face);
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
  tabs.forEach((t) => t.addEventListener('click', () => follow(machine.now)));
  if (theme() === 'binary') face();
}

// ---- registers -------------------------------------------------------------------------------
function debuggerPanel(root: HTMLElement): void {
  const reg = new Map($$('[data-reg]', root).map((r) => [r.dataset.reg!, r]));
  const now = $('[data-now]', root)!;
  const state = $('[data-state]', root)!;
  const goBtn = $<HTMLButtonElement>('[data-go]', root)!;
  const [mem, stack, where] = [$('[data-mem]', root)!, $('[data-stack]', root)!, $('[data-mem-at]', root)!];
  const flash = (el: HTMLElement, changed: boolean) => el.classList.toggle('is-changed', changed);
  machine.listen((m: Moment) => {
    const { cpu, was } = m;
    for (const k of ['ax', 'bx', 'cx', 'dx', 'si', 'di', 'sp', 'bp', 'ip', 'cs', 'ds', 'es', 'ss', 'fs', 'gs'] as const) {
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
    // What si points at: the letter that lodsb takes next, and the ones after it.
    const inside = cpu.si >= ORG && cpu.si < ORG + 512;
    where.textContent = inside ? hex(cpu.si) : 'not in the sector yet';
    const from = inside ? cpu.si : ORG + 0x31;
    mem.replaceChildren(
      ...[0, 1, 2].map((k) => {
        const row = machine.peek(from + k * 8, 8);
        const li = document.createElement('li');
        const first = Object.assign(document.createElement('b'), { textContent: hex(row[0], 2) });
        li.append(Object.assign(document.createElement('span'), { textContent: hex(from + k * 8) }), ' ', k || !inside ? hex(row[0], 2) : first, ` ${row.slice(1).map((x) => hex(x, 2)).join(' ')}  ${row.map((x) => (x > 31 && x < 127 ? String.fromCharCode(x) : '.')).join('')}`);
        return li;
      }),
    );
    const words = Math.max(0, Math.min(4, (ORG - cpu.sp) / 2));
    stack.textContent = words ? Array.from({ length: words }, (_, k) => machine.peek(cpu.sp + k * 2, 2)).map(([lo, hi]) => hex(lo | (hi << 8))).join(' ') : 'empty';
    const stuck = cpu.fault && (cpu.fault === 'refused' ? 'The BIOS did not start it: the sector does not end in 55 aa' : `Stopped at ${hex(cpu.ip)}: this small emulator does not know ${m.next.text}`);
    const paused = stuck ? stuck : m.running ? 'Running' : cpu.halted ? `Halted after ${cpu.steps} instructions` : cpu.steps ? `Paused at ${hex(cpu.ip)}, ${cpu.steps} ${cpu.steps === 1 ? 'instruction' : 'instructions'} run` : `Paused at ${hex(ORG)}, before the first instruction`;
    state.textContent = paused;
    goBtn.querySelector('[data-label]')!.textContent = m.running ? 'Pause' : cpu.halted || cpu.fault ? 'Run again' : 'Run';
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
  const field = $<HTMLInputElement>('[data-byte]', root)!;
  const undo = $<HTMLButtonElement>('[data-restore]', root)!;
  const note = $('.pane-bar .note', root)!;
  const info: [string, number, number, number | null][] = JSON.parse($('script[type="application/json"]', root)!.textContent!);
  const value = (i: number) => machine.typed.get(i) ?? BOOT_BIN[i];
  const CODE = 0x31; // where the message starts
  const zeros = $('[data-zeros]', root)!;
  const open = () => grid.classList.add('is-open');
  zeros.addEventListener('click', () => {
    open();
    show(0x50, true);
  });
  let at = 0;
  let half = ''; // the first of two digits
  const show = (i: number, focus = false) => {
    if (i >= 0x50 && i < 0x1f0) open();
    if (half) (cells[at].textContent = hex(value(at), 2)), (half = '');
    cells[at].tabIndex = -1;
    at = i;
    const c = cells[i];
    c.tabIndex = 0;
    if (focus) c.focus();
    const v = value(i);
    const span = info.find(([, from, n]) => i >= from && i < from + n)!;
    let [name, from, n] = span as [string, number, number, number | null];
    if (machine.typed.size && i < CODE) {
      const ins = machine.listing().find((x) => i + ORG >= x.at && i + ORG < x.at + x.len);
      if (ins) [name, from, n] = [ins.text, ins.at - ORG, ins.len];
    }
    cells.forEach((x, k) => x.classList.toggle('is-same', k >= from && k < from + n && n < 100));
    const was = machine.typed.has(i) ? `, was ${hex(BOOT_BIN[i], 2)}` : span[3] ? `, line ${span[3]}` : '';
    what.textContent = `${hex(i, 3)} ${hex(v, 2)} ${v > 31 && v < 127 && i < CODE ? `'${String.fromCharCode(v)}' ` : ''}${name.replace(/^message: /, '')}${was}`;
    if (document.activeElement !== field) field.value = hex(v, 2);
  };
  // ---- typing over a byte
  const put = (v: number) => {
    half = '';
    machine.type(at, v);
    say(`Byte ${hex(at, 3)} is now ${hex(v, 2)}. ${what.textContent}`);
  };
  field.addEventListener('focus', () => field.select());
  field.addEventListener('input', () => {
    field.value = field.value.toLowerCase().replace(/[^0-9a-f]/g, '').slice(0, 2);
    if (field.value.length === 2) put(parseInt(field.value, 16));
  });
  field.addEventListener('blur', () => (field.value = hex(value(at), 2)));
  undo.addEventListener('click', () => {
    machine.restore();
    grid.focus();
    say('The sector is as it was built.');
  });
  let version = 0;
  let mine = false; // a visitor is reading bytes: the machine no longer moves the reading
  grid.addEventListener('pointerleave', () => (mine = false));
  grid.addEventListener('pointerover', (e) => {
    mine = true;
    const c = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    // While a byte is being written, looking at others does not take it away.
    if (c && !grid.contains(document.activeElement) && document.activeElement !== field) show(Number(c.dataset.i));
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
    if (!e.ctrlKey && !e.altKey && !e.metaKey && /^[0-9a-f]$/i.test(e.key)) {
      e.preventDefault();
      if (!half) {
        half = e.key.toLowerCase();
        cells[at].textContent = `${half}_`;
        return;
      }
      put(parseInt(half + e.key, 16));
      if (at < 511) show(at + 1, true);
      return;
    }
    if (e.key === 'Escape' && half) return e.stopPropagation(), show(at, true);
    const line = cells[8].offsetTop > cells[0].offsetTop ? 8 : 16;
    // Past the folded zeros in one step.
    if (!grid.classList.contains('is-open') && ((e.key === 'ArrowDown' && at + line >= 0x50 && at < 0x50) || (e.key === 'ArrowUp' && at >= 0x1f0 && at - line < 0x1f0))) {
      e.preventDefault();
      return show(e.key === 'ArrowDown' ? 0x1f0 + (at % 16) : 0x40 + (at % 16), true);
    }
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: line, ArrowUp: -line, Home: -(at % line), End: line - 1 - (at % line), PageDown: 128, PageUp: -128 }[e.key];
    if (by === undefined) return;
    e.preventDefault();
    show(Math.min(511, Math.max(0, at + by)), true);
  });
  machine.listen((m) => {
    const now = m.next.at - ORG;
    if (m.version !== version) {
      version = m.version;
      cells.forEach((c, i) => {
        c.textContent = hex(value(i), 2);
        c.classList.toggle('is-typed', machine.typed.has(i));
      });
      const n = machine.typed.size;
      undo.hidden = !n;
      note.textContent = n ? `${n} changed` : '512 bytes';
      show(at);
    }
    cells.forEach((c, i) => c.classList.toggle('is-now', !m.cpu.fault && i >= now && i < now + m.next.len));
    if (!mine && now >= 0 && now < 512 && !root.contains(document.activeElement)) show(now);
  });
}

// ---- the machine's screen and serial port ----------------------------------------------------
function screen(root: HTMLElement): void {
  const [words, com] = [$('[data-vga]', root)!, $('[data-com]', root)!];
  const show = vga($<HTMLCanvasElement>('[data-tube]', root)!, (cols) => ($('.pane-bar .note', root)!.textContent = `${cols} columns of text`));
  machine.listen(({ cpu }) => {
    words.textContent = cpu.screen.replace(/\r/g, '');
    com.textContent = cpu.serial.replace(/\r/g, '').replace(/[\0-\x09\x0b-\x1f]/g, '·').slice(-600);
    show(BIOS + cpu.screen);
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

/** Boots it once when the bench comes into view and stops in the middle of the message, at line 19. */
function begin(): void {
  const bench = $('.grid');
  if (!bench) return;
  const seen = new IntersectionObserver(
    (list) => {
      if (!list.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      if (machine.now.cpu.steps || machine.now.running) return;
      machine.go(calm(), (c) => c.screen.length === 6 && c.ip === ORG + 0x11, 2);
    },
    { rootMargin: '0px 0px -25% 0px' },
  );
  seen.observe(bench);
}

export function mountPanels(): void {
  const kinds: Record<string, (r: HTMLElement) => void> = { editor, debugger: debuggerPanel, sector, machine: screen, build, terminal };
  for (const p of $$('[data-kind]')) kinds[p.dataset.kind!]?.(p);
  begin();
  // A step seen once explains the set: from here every panel shows the same machine.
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
