// A few files in memory, which the editor and the terminal of the home page share. Nothing leaves the page,
// and it is gone with it.
export type Content = string | Uint8Array;
export const HOME = '/boot-sector';

export interface Entry {
  name: string;
  folder: boolean;
  size: number;
}

export class Files {
  private all = new Map<string, Content>();
  private folders = new Set(['/', HOME]);
  private heard = new Set<(path: string, by: unknown) => void>();

  constructor(first: Record<string, Content> = {}) {
    for (const [name, content] of Object.entries(first)) this.all.set(this.at(name), content);
  }

  /** The whole address of a file or folder, seen from another. */
  at(path: string, from = HOME): string {
    const out: string[] = [];
    for (const part of (path.startsWith('/') ? path : path === '~' || path.startsWith('~/') ? HOME + path.slice(1) : `${from}/${path}`).split(/[/\\]+/)) {
      if (part === '..') out.pop();
      else if (part && part !== '.') out.push(part);
    }
    return `/${out.join('/')}`;
  }
  /** Tells when a file is written or gone, and who did it. */
  listen(f: (path: string, by: unknown) => void): void {
    this.heard.add(f);
  }
  private tell(path: string, by: unknown): void {
    for (const f of this.heard) f(path, by);
  }

  is(path: string): 'file' | 'folder' | null {
    return this.all.has(path) ? 'file' : this.folders.has(path) ? 'folder' : null;
  }
  read(path: string): Content | null {
    return this.all.get(path) ?? null;
  }
  /** What a file says, if it is a text. */
  text(path: string): string | null {
    const c = this.all.get(path);
    return typeof c === 'string' ? c : null;
  }
  bytes(path: string): Uint8Array | null {
    const c = this.all.get(path);
    return typeof c === 'string' ? new TextEncoder().encode(c) : (c ?? null);
  }
  /** Writes a file. False when there is no folder for it, or a folder has its name. */
  write(path: string, content: Content, by: unknown = null): boolean {
    if (this.folders.has(path) || !this.folders.has(this.parent(path))) return false;
    this.all.set(path, content);
    this.tell(path, by);
    return true;
  }
  folder(path: string): boolean {
    if (this.all.has(path) || !this.folders.has(this.parent(path))) return false;
    this.folders.add(path);
    return true;
  }
  /** Takes away a file, or a folder with all that is in it. */
  remove(path: string, by: unknown = null): void {
    for (const f of [...this.all.keys()])
      if (f === path || f.startsWith(`${path}/`)) {
        this.all.delete(f);
        this.tell(f, by);
      }
    for (const f of [...this.folders]) if (f === path || f.startsWith(`${path}/`)) this.folders.delete(f);
  }
  parent(path: string): string {
    return path.slice(0, path.lastIndexOf('/')) || '/';
  }
  list(path: string): Entry[] {
    const inside = (p: string) => p !== path && this.parent(p) === path;
    const name = (p: string) => p.slice(p.lastIndexOf('/') + 1);
    const folders = [...this.folders].filter(inside).map((p) => ({ name: name(p), folder: true, size: 0 }));
    const files = [...this.all.keys()].filter(inside).map((p) => ({ name: name(p), folder: false, size: this.bytes(p)!.length }));
    return [...folders, ...files].sort((a, b) => a.name.localeCompare(b.name));
  }
}

/** Bytes as `hexdump -C` shows them; `short` leaves out rows that repeat. */
export function dump(data: Uint8Array, short = false, wide = 16): string {
  const hex = (n: number, w = 2) => n.toString(16).padStart(w, '0');
  // A narrow one leaves out what it can.
  const [half, place, gap] = wide < 16 ? [Infinity, 4, ' '] : [7, 8, '  '];
  const out: string[] = [];
  let last = '';
  for (let at = 0; at < data.length; at += wide) {
    const row = [...data.subarray(at, at + wide)];
    const digits = Array.from({ length: wide }, (_, i) => (i < row.length ? `${hex(row[i])} ` : '   ') + (i === half ? ' ' : '')).join('');
    const line = `${digits}${gap.slice(1)}|${row.map((b) => (b > 31 && b < 127 ? String.fromCharCode(b) : '.')).join('')}|`;
    if (short && row.length === wide && line === last) {
      if (out[out.length - 1] !== '*') out.push('*');
      continue;
    }
    last = line;
    out.push(`${hex(at, place)}${gap}${line}`);
  }
  if (short) out.push(hex(data.length, place));
  return out.join('\n');
}
