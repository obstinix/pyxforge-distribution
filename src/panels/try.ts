// The first screen's own boot sector: type over the message it prints, see its bytes, and boot it. The
// machine is the one the panels further down show, so they have the same bytes in them.
import { $, $$, calm, say } from '../ui/env';
import { machine } from './machine';
import { AT, message } from './message';
import { BIOS, vga } from './vga';

const form = $<HTMLFormElement>('[data-try]');
if (form) {
  const input = $<HTMLInputElement>('input', form)!;
  const cells = $$('[data-try-hex] span', form);
  const note = $('[data-try-note]', form)!;
  const show = () => {
    const bytes = message(input.value);
    cells.forEach((c, i) => {
      c.textContent = bytes.get(AT + i)!.toString(16).padStart(2, '0');
      c.classList.toggle('is-off', i > input.value.length + 1);
    });
  };
  const ask = $('.try-ask', form)!;
  const tell = (text: string) => ((note.textContent = text), (ask.hidden = !!text));
  input.addEventListener('input', () => {
    show();
    tell('Now boot it, or press Enter');
  });
  let said = '';
  let mine = false;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    mine = true;
    qemu.hidden = false;
    print ??= vga($<HTMLCanvasElement>('canvas', qemu)!, () => {}, 40);
    machine.write(message(input.value));
    document.dispatchEvent(new CustomEvent('try:boot'));
    machine.go(calm());
  });
  // Where the graph does not draw the window, the message is written into its picture.
  const screen = $('[data-said]')!;
  // QEMU's own window comes up over the editor, in the text mode with the large letters.
  const qemu = $('[data-qemu]')!;
  let print: ((text: string) => void) | null = null;
  $('[data-qemu-close]')!.addEventListener('click', () => {
    qemu.hidden = true;
    document.dispatchEvent(new CustomEvent('try:close'));
    input.focus({ preventScroll: true });
  });
  machine.listen(({ cpu, running }) => {
    if (mine) {
      print?.(BIOS + cpu.screen);
      screen.hidden = false;
      screen.textContent = cpu.serial.trim() + (running ? '▌' : '');
    }
    if (running && mine) tell('Booting');
    if (!cpu.halted || running || !mine) return;
    const text = cpu.serial.trim();
    tell(`Printed in ${cpu.steps} instructions`);
    if (text !== said) say(`The machine printed: ${(said = text) || 'nothing'}`);
  });
  show();
  // On a phone QEMU's screen is there from the start, in place of the picture of the whole window.
  if (matchMedia('(max-width: 599px)').matches) {
    print = vga($<HTMLCanvasElement>('canvas', qemu)!, () => {}, 40);
    print(`${BIOS}PyxForge boot sector OK\r\n`);
  }
}
