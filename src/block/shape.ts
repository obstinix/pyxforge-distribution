// The logo as a solid: the places where both of its letters are. The P is seen from the front, the F from
// the right. x goes to the right, y down, z away from the front. That leaves thirty bricks.
const P = ['####', '#..#', '#..#', '####', '#...', '#...'];
const F = ['####', '#...', '###.', '#...', '#...', '#...'];

export type Cell = [x: number, y: number, z: number];

/** Row by row from the top; in a row those that are seen first come first: the front, then the right side. */
export const CELLS: Cell[] = P.flatMap((row, y) => {
  const all: Cell[] = [];
  for (let z = 0; z < 4; z++) for (let x = 0; x < 4; x++) if (row[x] === '#' && F[y][z] === '#') all.push([x, y, z]);
  const seen = ([x, , z]: Cell) => (z === 0 ? x : x === 3 ? 4 + z : 10 + z * 4 + x);
  return all.sort((a, b) => seen(a) - seen(b));
});

/**
 * A brick: as high as a row, and as wide and deep as makes both letters those of the logo when the solid is
 * seen from between them, 45 degrees from each and from a little above (a slope of one in four).
 */
export const TILT = Math.asin(1 / 4);
export const BRICK = [Math.cos(TILT) / Math.SQRT1_2, 1, Math.cos(TILT) / Math.SQRT1_2] as const;

/** Where a brick's middle is, from the middle of the solid; y goes up here, and the front looks along +z. */
export const place = ([x, y, z]: Cell): [number, number, number] => [(x - 1.5) * BRICK[0], (2.5 - y) * BRICK[1], (1.5 - z) * BRICK[2]];

/** How the text lies on a brick: columns, rows on an upright face, rows on the top and the bottom. */
export const COLS = 16;
export const ROWS = 6;
export const FLAT_ROWS = 8;
export const LINES = 4 * ROWS + 2 * FLAT_ROWS;
