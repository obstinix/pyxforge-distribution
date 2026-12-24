// The colours of the graph. A colour stands for a part of the work; everything else is a shade of the
// ground.
import { hex } from '../gl/gl';
import type { Look } from './scene';
import type { Group } from './types';

const GROUPS: Record<Group, string> = { edit: '#e6d3b1', build: '#dfa254', boot: '#6fb8a8', debug: '#ec5f74', git: '#a690d8', window: '#a4c4f4', core: '#d8cfc0', tools: '#948b7e' };
const SHADES: Record<Exclude<keyof Look, 'groups'>, string> = { back: '#000000', pane: '#12100e', line: '#8d867b', text: '#e9e1d3', faint: '#8d867b', strong: '#e9e1d3', accent: '#e9e1d3' };

export const LOOK = { ...Object.fromEntries(Object.entries(SHADES).map(([k, v]) => [k, hex(v)])), groups: Object.values(GROUPS).map(hex) } as Look;
