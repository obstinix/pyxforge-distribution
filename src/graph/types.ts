// The graph data scripts/graph.mjs writes.
export type Group = 'edit' | 'build' | 'boot' | 'debug' | 'git' | 'window' | 'core' | 'tools';

export interface Package {
  path: string;
  name: string;
  group: Group;
  about: string;
  lines: number;
  tests: number;
  files: [name: string, lines: number][];
  at: [number, number, number];
  r: number;
  /** Its turn when the program is compiled: 0 waits for nothing. */
  level: number;
}
export interface GraphData {
  repo: string;
  tag: string | null;
  commit: string;
  totals: { packages: number; files: number; lines: number; links: number };
  nodes: Package[];
  /** From package, to package, in how many files. */
  links: [number, number, number][];
}
/** One file's passage, the class of each character, and the start of its machine code. */
export interface Sheet {
  t: string;
  c: string;
  b: string;
}
export interface SheetData {
  commit: string;
  sheets: Sheet[][];
}

export const GROUP_NAMES: Record<Group, string> = {
  edit: 'Edit',
  build: 'Build',
  boot: 'Boot',
  debug: 'Debug',
  git: 'Git',
  window: 'Window',
  core: 'Core',
  tools: 'Release tools',
};
export const GROUPS = Object.keys(GROUP_NAMES) as Group[];
