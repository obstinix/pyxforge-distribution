// The desk of the home page: an editor, a terminal and a machine that are three views of one thing. The page
// arrives with the desk as it is after a first `pyxforge run` (src/lib/desk.ts); this goes on from there.
import cliUrl from '../data/cli.json?url';
import asm from '../data/boot-sector/boot.asm?raw';
import toml from '../data/boot-sector/pyxforge.toml?raw';
import { Files, HOME } from '../panels/files';
import { Machine } from '../panels/machine';
import { Shell, type Run } from '../panels/shell';
import { mountLoose } from '../physics/loose';
import { ascii } from '../ui/ascii';
import { $, $$ } from '../ui/env';
import { mountEditor } from './editor';
import { mountTerminal } from './terminal';
import { mountView } from './view';

export async function mountDesk(): Promise<void> {
  const desk = $('[data-desk]');
  if (!desk) return;
  const win = (name: string) => $(`[data-win="${name}"]`, desk)!;
  const files = new Files({ 'boot.asm': asm.replace(/\r/g, ''), 'pyxforge.toml': toml.replace(/\r/g, '') });
  const at = (file: string) => files.at(file, HOME);
  const machine = new Machine();
  // On a phone the screen has the other text mode of a PC, with 40 columns.
  const narrow = matchMedia('(max-width: 599px)');
  const mode = () => (machine.cols = narrow.matches ? 40 : 80);
  narrow.addEventListener('change', mode);
  mode();

  const editor = mountEditor(win('editor'), files, (path, line) => shell.toggle(path.slice(HOME.length + 1), line));
  /** Shows a file in the editor, with the cursor in it. */
  const show = (path: string, line?: number) => {
    editor.open(path, line, true);
    weight.front(win('editor'));
  };
  const { terminal, use } = mountTerminal($('[data-term]', desk)!, (file, line) => show(at(file), line));
  let runs: Promise<Record<string, Run>> | null = null;
  let begun = false;
  const shell: Shell = new Shell(files, machine, {
    print: (text, kind) => begun && terminal.print(text, kind),
    write: (text) => begun && terminal.write(text),
    clear: () => terminal.clear(),
    columns: () => terminal.columns(),
    edit: (path) => show(path),
    recorded: () => (runs ??= fetch(cliUrl).then(async (r) => ((await r.json()) as { runs: Record<string, Run> }).runs).catch((e: Error) => ((runs = null), Promise.reject(e)))),
    built: ({ notes }) => {
      const said = notes.filter((n) => n.kind !== 'info');
      const first = said.find((n) => n.kind === 'error') ?? said[0];
      editor.wrong(at(first?.file ?? 'boot.asm'), said.filter((n) => n.file === first.file).sort((a, b) => Number(b.kind === 'error') - Number(a.kind === 'error')));
      if (first) editor.open(at(first.file), first.line);
    },
  }).remember();

  for (const f of ['pyxforge.toml', 'boot.asm']) editor.open(at(f));
  // What the page shows already was printed by this command. It is done again without a word, so that files,
  // machine and history are what they seem to be.
  machine.quick = true;
  await shell.run('pyxforge run');
  machine.quick = false;
  begun = true;
  mountView(win('machine'), machine);
  use(shell);
  // The editor shows where the machine stands. Only what lasts until the next picture counts: every machine is
  // paused for a moment before it runs.
  let asked = 0;
  let told = false;
  const mark = () => {
    asked = 0;
    if (machine.state === 'waiting' && !told) terminal.print('It waits for a key: click the Machine and type.', 'note');
    told = machine.state === 'waiting' || (told && machine.busy);
    const here = machine.state === 'paused' ? shell.line(machine.next.at) : null;
    const stops = shell.stops();
    for (const f of new Set(['boot.asm', ...stops.map((s) => s.file), ...(here ? [here.file] : [])])) editor.at(at(f), here?.file === f ? here.line : null, stops.filter((s) => s.file === f).map((s) => s.line));
  };
  machine.view(() => (asked ||= requestAnimationFrame(mark)));

  const weight = mountLoose(desk, (x, y, speed) => {
    // What falls hard sends a ripple through the picture behind it.
    if (speed > 420) ascii?.wave(x, y);
  });
  // Escape leads out of a window, to its tab: Tab is a key of the terminal and of the editor.
  for (const w of $$('[data-win]', desk))
    w.addEventListener('keydown', (e) => {
      const tab = $('[data-tab]', w)!;
      if (e.key !== 'Escape' || e.defaultPrevented || document.activeElement === tab) return;
      e.preventDefault();
      e.stopPropagation();
      tab.focus({ preventScroll: true });
    });
  const how = $('#desk-how', desk)!;
  if (matchMedia('(pointer: coarse)').matches) how.textContent = how.dataset.touch!;
  desk.classList.add('is-ready');
}
