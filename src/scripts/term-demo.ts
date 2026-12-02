// The interactive terminal: a small shell over the boot-sector example that runs in the page.
// PyxForge output is replayed from a real recorded session; the shell's own messages begin with
// "demo:". Nothing is built, booted or debugged here, and the panel says so.
import { ASM, BUILD_OUT, DOCTOR_OUT, HELP, RUN_OUT, TOML, VERSION_LINE, inspectOut } from '../lib/demo-session';

interface State {
  built: boolean;
  history: string[];
}

const FILES = ['boot.asm', 'pyxforge.toml', 'README.md'];
const COMMANDS = ['help', 'ls', 'cat boot.asm', 'cat pyxforge.toml', 'pyxforge build', 'pyxforge inspect build/boot.bin', 'pyxforge run', 'pyxforge doctor', 'pyxforge --version', 'pyxforge help', 'pyxforge debug', 'history', 'clear', 'reset'];
const NEXT: Record<string, string[]> = {
  start: ['pyxforge build', 'cat pyxforge.toml', 'help'],
  build: ['pyxforge inspect build/boot.bin', 'pyxforge run', 'ls'],
  run: ['pyxforge debug', 'pyxforge doctor', 'reset'],
};

export function mount(root: HTMLElement) {
  const out = root.querySelector<HTMLElement>('[data-out]')!;
  const form = root.querySelector<HTMLFormElement>('[data-form]')!;
  const input = root.querySelector<HTMLInputElement>('[data-input]')!;
  const chips = root.querySelector<HTMLElement>('[data-chips]')!;
  const status = root.querySelector<HTMLElement>('[data-status]');
  const state: State = { built: false, history: [] };
  let cursor = -1;

  const line = (text: string, cls = '') => {
    const el = document.createElement('div');
    el.className = `ln ${cls}`.trim();
    el.textContent = text;
    out.appendChild(el);
    return el;
  };
  const block = (text: string, cls = '') => text.split('\n').forEach((t) => line(t || ' ', cls));
  const echo = (cmd: string) => {
    const el = line('', 'in');
    const ps = document.createElement('span');
    ps.className = 'ps';
    ps.textContent = 'PS> ';
    el.append(ps, cmd);
  };
  const demo = (text: string) => line(`demo: ${text}`, 'demo');
  const scroll = () => out.scrollTo({ top: out.scrollHeight });

  const suggest = (key: keyof typeof NEXT) => {
    chips.replaceChildren(
      ...NEXT[key].map((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip';
        b.textContent = c;
        b.addEventListener('click', () => {
          input.value = c;
          run(c);
          input.focus();
        });
        return b;
      }),
    );
  };

  const exec = (raw: string) => {
    const cmd = raw.trim().replace(/\s+/g, ' ');
    const [head, ...args] = cmd.split(' ');
    const sub = head === 'pyxforge' ? (args[0] ?? '') : null;
    if (!cmd) return;
    if (cmd === 'help') {
      block(
        [
          'This terminal runs in your browser over the boot-sector example. Try:',
          '  ls, cat boot.asm, cat pyxforge.toml',
          '  pyxforge build, pyxforge inspect build/boot.bin, pyxforge run',
          '  pyxforge doctor, pyxforge --version, pyxforge help, pyxforge debug',
          '  history, clear, reset   (Tab completes; Up and Down recall)',
        ].join('\n'),
        'aside',
      );
      return;
    }
    if (cmd === 'clear') return void out.replaceChildren();
    if (cmd === 'reset') {
      state.built = false;
      state.history = [];
      out.replaceChildren();
      demo('the project is back to its source files; history cleared.');
      suggest('start');
      return;
    }
    if (cmd === 'history') return void block(state.history.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`).join('\n') || ' ');
    if (head === 'ls' || head === 'dir') {
      block([...FILES, ...(state.built ? ['build/'] : [])].join('   '));
      return;
    }
    if (head === 'cat' || head === 'type' || head === 'Get-Content') {
      const f = args[0];
      if (f === 'boot.asm') return void block(ASM, 'src');
      if (f === 'pyxforge.toml') return void block(TOML, 'src');
      if (f === 'README.md') return void demo('the README is on GitHub: github.com/obstinix/PyxForge/tree/main/examples/boot-sector');
      return void line(`${head}: ${f ?? '(no file)'}: no such file`, 'err');
    }
    if (sub !== null) {
      if (sub === '--version' || sub === 'version') return void line(VERSION_LINE);
      if (sub === 'help' || sub === '') return void block(HELP);
      if (sub === 'build') {
        block(BUILD_OUT);
        state.built = true;
        suggest('build');
        return;
      }
      if (sub === 'inspect') {
        if (args[1] !== 'build/boot.bin' && args[1] !== 'build\\boot.bin') return void demo('this demonstration can inspect build/boot.bin.');
        if (!state.built) return void demo('build/boot.bin does not exist yet: run pyxforge build first.');
        return void block(inspectOut());
      }
      if (sub === 'run' && args.includes('--debug')) {
        demo('pyxforge run --debug boots QEMU waiting for GDB on port 1234 (gdb_port in pyxforge.toml).');
        demo('the desktop app connects to it for you: F9 sets a breakpoint, Ctrl+Shift+D starts Debug in QEMU.');
        return;
      }
      if (sub === 'run') {
        if (!state.built) {
          // pyxforge run builds first; the recorded session built separately, so show both.
          block(BUILD_OUT);
          state.built = true;
        }
        block(RUN_OUT, 'run');
        line('demo: QEMU halts here, as the boot sector does; in a real terminal Ctrl+C stops it.', 'demo');
        suggest('run');
        return;
      }
      if (sub === 'doctor') return void block(DOCTOR_OUT);
      if (sub === 'debug') {
        demo('debugging is the desktop app’s job: set a breakpoint with F9 and press Ctrl+Shift+D (Debug in QEMU).');
        demo('GDB then stops at 0x7C00, the first instruction (FA: cli), with registers, memory and disassembly beside the editor.');
        demo('pyxforge run --debug starts QEMU waiting for GDB on port 1234 for your own debugger.');
        return;
      }
      return void line(`pyxforge: unknown command "${sub}" (try pyxforge help)`, 'err');
    }
    demo(`${head} is not part of this demonstration. Type help to see what is.`);
  };

  const run = (raw: string) => {
    const cmd = raw.trim();
    echo(cmd);
    if (cmd) {
      state.history.push(cmd);
      exec(cmd);
    }
    cursor = -1;
    input.value = '';
    scroll();
    if (status) status.textContent = state.built ? 'build/boot.bin: 512 bytes' : 'not built';
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    run(input.value);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && state.history.length) {
      e.preventDefault();
      cursor = cursor < 0 ? state.history.length - 1 : Math.max(0, cursor - 1);
      input.value = state.history[cursor];
    } else if (e.key === 'ArrowDown' && cursor >= 0) {
      e.preventDefault();
      cursor = cursor + 1 >= state.history.length ? -1 : cursor + 1;
      input.value = cursor < 0 ? '' : state.history[cursor];
    } else if (e.key === 'Tab' && input.value.trim()) {
      const hits = COMMANDS.filter((c) => c.startsWith(input.value.trimStart()));
      if (hits.length) {
        e.preventDefault();
        if (hits.length === 1) input.value = hits[0];
        else {
          // Complete the shared prefix, and list the choices.
          let p = hits[0];
          for (const h of hits) while (!h.startsWith(p)) p = p.slice(0, -1);
          input.value = p;
          echo(input.value);
          block(hits.join('   '), 'aside');
          scroll();
        }
      }
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      out.replaceChildren();
    }
  });
  // Clicking anywhere in the screen (not on a selection) puts the caret in the prompt.
  out.addEventListener('mouseup', () => {
    if (!getSelection()?.toString()) input.focus({ preventScroll: true });
  });
  root.querySelector('[data-reset]')?.addEventListener('click', () => {
    run('reset');
    input.focus();
  });
  root.querySelector('[data-copy-transcript]')?.addEventListener('click', async (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    const label = b.querySelector('[data-copy-label]');
    try {
      await navigator.clipboard.writeText(out.innerText.trim());
      if (label) label.textContent = 'Copied';
      b.dataset.done = '';
    } catch {
      if (label) label.textContent = 'Select and copy';
    }
    setTimeout(() => {
      if (label) label.textContent = 'Copy';
      delete b.dataset.done;
    }, 1600);
  });

  suggest('start');

  // The first time the panel is mostly in view, and only if the visitor has not started typing,
  // it types and runs `pyxforge build` once, so the screen shows a real result instead of an
  // empty pane. Reduced motion skips the typing. The replay is not announced; what the visitor
  // runs is. Any key, click or focus in the prompt stops it.
  const AUTO = 'pyxforge build';
  let auto = 0;
  let stopped = false;
  const stop = () => {
    stopped = true;
    clearTimeout(auto);
  };
  input.addEventListener('focus', stop, { once: true });
  root.addEventListener('pointerdown', stop, { once: true });
  const play = () => {
    if (stopped || state.history.length) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let i = still ? AUTO.length : 0;
    const step = () => {
      if (stopped) return void (input.value = '');
      input.value = AUTO.slice(0, i);
      if (i++ < AUTO.length) {
        auto = window.setTimeout(step, 55 + Math.random() * 45);
        return;
      }
      auto = window.setTimeout(() => {
        if (stopped) return void (input.value = '');
        out.setAttribute('aria-live', 'off');
        run(AUTO);
        window.setTimeout(() => out.setAttribute('aria-live', 'polite'), 600);
      }, still ? 0 : 380);
    };
    step();
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          io.disconnect();
          auto = window.setTimeout(play, 450);
        }
      },
      { threshold: 0.6 },
    );
    io.observe(root);
  }
}
