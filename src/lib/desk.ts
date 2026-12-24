// The desk of the home page as it is before anything runs in the browser: the terminal after a first
// `pyxforge run`, the two files, and the machine's screen. It is made when the site is built, by the same
// code that goes on with it in the page.
import { deflateSync } from 'node:zlib';
import cli from '../data/cli.json';
import asm from '../data/boot-sector/boot.asm?raw';
import toml from '../data/boot-sector/pyxforge.toml?raw';
import { Files } from '../panels/files';
import { Machine } from '../panels/machine';
import { COLOURS, pixels } from '../panels/screen';
import { Shell, type Kind, type Run } from '../panels/shell';

export const SOURCES: Record<string, string> = { 'boot.asm': asm.replace(/\r/g, ''), 'pyxforge.toml': toml.replace(/\r/g, '') };
export const FIRST = 'pyxforge run';
export const HELLO = 'Type help for what this terminal can do.';

/** A picture with a palette, twice as large, as PNG: so it looks like the live screen when it is made smaller. */
function png(small: { width: number; height: number; data: Uint8Array }): string {
  const [width, height] = [small.width * 2, small.height * 2];
  const data = Uint8Array.from({ length: width * height }, (_, i) => small.data[((i / width) >> 1) * small.width + ((i % width) >> 1)]);
  const table = Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  const crc = (b: Uint8Array) => (b.reduce((c, x) => table[(c ^ x) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;
  const part = (type: string, body: Uint8Array) => {
    const out = Buffer.alloc(12 + body.length);
    out.writeUInt32BE(body.length);
    out.write(type, 4, 'latin1');
    out.set(body, 8);
    out.writeUInt32BE(crc(out.subarray(4, 8 + body.length)), 8 + body.length);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width);
  head.writeUInt32BE(height, 4);
  head.set([4, 3, 0, 0, 0], 8); // four bits a pixel, with a palette
  const rows = Buffer.alloc(height * (width / 2 + 1));
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x += 2) rows[y * (width / 2 + 1) + 1 + x / 2] = (data[y * width + x] << 4) | data[y * width + x + 1];
  return `data:image/png;base64,${Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('PLTE', Uint8Array.from(COLOURS.flat())), part('IDAT', deflateSync(rows, { level: 9 })), part('IEND', new Uint8Array(0))]).toString('base64')}`;
}

export interface Said {
  text: string;
  kind: Kind;
}
async function play(cols: number): Promise<{ said: Said[]; screen: string }> {
  const files = new Files(SOURCES);
  const machine = new Machine();
  machine.cols = cols;
  machine.quick = true;
  const said: Said[] = [];
  let serial = '';
  const shell = new Shell(files, machine, {
    print: (text, kind = 'out') => {
      if (serial) said.push({ text: serial.replace(/\r?\n$/, ''), kind: 'out' });
      serial = '';
      said.push({ text, kind });
    },
    write: (text) => void (serial += text),
    clear: () => {},
    columns: () => 80,
    edit: () => {},
    recorded: async () => cli.runs as Record<string, Run>,
    built: () => {},
  });
  await shell.run(FIRST);
  return { said, screen: png(pixels(machine.mem)) };
}
const [wide, narrow] = await Promise.all([play(80), play(40)]);
export const said = wide.said;
export const screens = { wide: wide.screen, narrow: narrow.screen };
