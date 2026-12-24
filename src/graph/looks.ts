// The colours of the graph. A package is a block like the one on the home page: a front of the same bone,
// printed in ink, and a side in the colour of its part of the work. Those eight colours are for Explore, and
// explore.css has the same. Beside a text the graph is as quiet as the page: its sides are ash.
import { hex } from '../gl/gl';
import type { Look } from './scene';
import type { Group } from './types';

const GROUPS: Record<Group, string> = { edit: '#e6d3b1', build: '#dfa254', boot: '#6fb8a8', debug: '#ec5f74', git: '#a690d8', window: '#a4c4f4', core: '#cfc6b8', tools: '#a0978a' };
const SHADES: Record<Exclude<keyof Look, 'groups'>, string> = { back: '#000000', paper: '#e9e1d3', ink: '#2b231b', faint: '#756a5c', red: '#7a2734', grey: '#8d867b' };

export const LOOK = { ...Object.fromEntries(Object.entries(SHADES).map(([k, v]) => [k, hex(v)])), groups: Object.values(GROUPS).map(hex) } as Look;
export const QUIET: Look = { ...LOOK, groups: LOOK.groups.map(() => LOOK.grey) };
