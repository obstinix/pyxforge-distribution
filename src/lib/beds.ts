// The four beds of the site's one drawing: what PyxForge does, in the order you go down through
// it. Survey maps print each kind of rock as a repeated character, and so does everything here:
// the ASCII canvases, the 3D block, the broken edges of the page and the hover grain.
export const BEDS = [
  { id: 'edit', name: 'Edit', chars: '-=~_' },
  { id: 'build', name: 'Build', chars: '.:o°' },
  { id: 'boot', name: 'Boot', chars: '+x#*' },
  { id: 'debug', name: 'Debug', chars: 'v^<>' },
] as const;

export type ThemeName = 'surface' | 'bedrock';

/** Bed colours per theme, top to bottom. The same values are custom properties in tokens.css. */
export const BED_COLORS: Record<ThemeName, readonly string[]> = {
  surface: ['#f7dd3a', '#5cc49a', '#ff6b4a', '#8f7bea'],
  bedrock: ['#ffb52e', '#1fc7c1', '#f0479c', '#5b57f0'],
};

/** A patch of bed `i` as text, for places where the pattern is print and does not move. */
export const pattern = (i: number, cols: number, rows: number): string =>
  Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => BEDS[i].chars[(c * 7 + r * 5 + ((c * c + r) % 3)) % 4]).join('')).join('\n');
