// A message for the boot sector, in place of its own.
/** The message starts here in the sector, and has this much room before its line end. */
export const AT = 0x31;
const ROOM = 23;

/** The bytes of a message as boot.asm would write it: the text, a line end and a zero. */
export function message(text: string): Map<number, number> {
  const bytes = [...text.slice(0, ROOM)].map((c) => (c >= ' ' && c <= '~' ? c.charCodeAt(0) : 0x3f));
  const all = [...bytes, 13, 10, 0];
  return new Map(Array.from({ length: ROOM + 3 }, (_, i) => [AT + i, all[i] ?? 0]));
}
