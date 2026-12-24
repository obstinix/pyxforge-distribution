// Who made PyxForge, and what it is built with: said once, for the footer and for the credits page.
export const AUTHOR = ['obstinix', 'https://github.com/obstinix'] as const;
export const THANKS = ['t7-rehan', 'https://github.com/t7-rehan'] as const;

/** Name, address, and what it does here. The first five stand in the footer. */
export const BUILT_WITH = [
  ['Go', 'https://go.dev', 'the language it is written in'],
  ['Fyne', 'https://fyne.io', 'the toolkit that draws its window'],
  ['QEMU', 'https://www.qemu.org', 'the machine it boots'],
  ['GDB', 'https://www.sourceware.org/gdb/', 'the debugger it steps with'],
  ['NASM', 'https://www.nasm.us', 'the assembler of its boot sectors'],
  ['Chroma', 'https://github.com/alecthomas/chroma', 'the lexers that colour the code in its editor'],
  ['creack/pty', 'https://github.com/creack/pty', 'the pseudo-terminals it opens on Linux'],
] as const;
