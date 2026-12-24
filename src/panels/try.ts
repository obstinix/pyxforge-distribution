// The first screen's own boot sector: type over the message it prints, see its bytes, and boot it. The
// machine is the one the panels further down show, so they have the same bytes in them.
import { $, $$, calm, say } from '../ui/env';
import { machine } from './machine';
import { AT, message } from './message';

const form = $<HTMLFormElement>('[data-try]');
if (form) {
  const input = $<HTMLInputElement>('input', form)!;
  const cells = $$('[data-try-hex] span', form);
  const note = $('[data-try-note]', form)!;
  const first = note.textContent;
  const show = () => {
    const bytes = message(input.value);
    cells.forEach((c, i) => {
      c.textContent = bytes.get(AT + i)!.toString(16).padStart(2, '0');
      c.classList.toggle('is-off', i > input.value.length + 1);
    });
  };
  input.addEventListener('input', () => {
    show();
    note.textContent = 'Now boot it';
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    machine.write(message(input.value));
    document.dispatchEvent(new CustomEvent('try:boot'));
    machine.go(calm());
  });
  let said = '';
  machine.listen(({ cpu, running }) => {
    if (!cpu.halted || running || !machine.typed.size) return;
    const text = cpu.serial.trim();
    note.textContent = `Printed in ${cpu.steps} instructions`;
    if (text !== said) say(`The machine printed: ${(said = text) || 'nothing'}`);
  });
  // The panels further down can change the same bytes.
  document.addEventListener('try:reset', () => {
    note.textContent = first;
  });
  show();
}
