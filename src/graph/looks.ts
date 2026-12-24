// The colours of the graph in the two themes. A colour stands for a part of the work; everything else
// is a shade of the ground.
import { hex } from '../gl/gl';
import type { Look } from './scene';
import type { Group } from './types';

export const GROUP_COLORS: Record<'source' | 'binary', Record<Group, string>> = {
  source: { edit: '#e6d3b1', build: '#dfa254', boot: '#6fb8a8', debug: '#ec5f74', git: '#a690d8', window: '#a4c4f4', core: '#d8cfc0', tools: '#948b7e' },
  binary: { edit: '#cfd8e6', build: '#ffb224', boot: '#58b7e8', debug: '#ff7a45', git: '#9d9bf0', window: '#9dbdec', core: '#a7afbb', tools: '#6c7683' },
};

const look = (o: Record<Exclude<keyof Look, 'groups'>, string>, g: Record<Group, string>): Look =>
  ({ ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, hex(v)])), groups: Object.values(g).map(hex) }) as Look;

export const LOOKS: [Look, Look] = [
  look({ back: '#0f0d0b', pane: '#1f1b18', line: '#5a5148', text: '#e4dccf', faint: '#82796d', strong: '#fff6e8', accent: '#ec5f74' }, GROUP_COLORS.source),
  look({ back: '#07090c', pane: '#0f141a', line: '#3d4c5e', text: '#cfd8e4', faint: '#5a6879', strong: '#f4f8ff', accent: '#ffb224' }, GROUP_COLORS.binary),
];
