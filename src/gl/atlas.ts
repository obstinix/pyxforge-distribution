// The site's characters as a texture, drawn from its own code face. A character is a number from 0:
// printable ASCII first, then a few marks.
export const COLS = 16;
export const ROWS = 7;
const MARKS = '─│·●■▸×┼░▒▓█';
/** The width of a character cell as a share of its height. */
const ASPECT = 0.465;

export const glyph = (ch: string): number => {
  const c = ch.charCodeAt(0);
  if (c >= 32 && c < 127) return c - 32;
  const m = MARKS.indexOf(ch);
  return m < 0 ? 0 : 95 + m;
};

const FACE = 'PF Source';

export async function atlas(gl: WebGL2RenderingContext, weight = 500): Promise<WebGLTexture> {
  // Big enough for a name at 60 px on a sharp screen; mipmaps do the rest.
  const h = Math.min(144, Math.floor(gl.getParameter(gl.MAX_TEXTURE_SIZE) / ROWS));
  const w = Math.round(h * 0.625);
  const px = h * 0.75;
  await document.fonts.load(`${weight} ${px}px "${FACE}"`);
  const c = document.createElement('canvas');
  c.width = w * COLS;
  c.height = h * ROWS;
  const g = c.getContext('2d', { alpha: false })!;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const t = gl.createTexture()!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.font = `${weight} ${px}px "${FACE}", monospace`;
  for (let i = 0; i < COLS * ROWS; i++) {
    const ch = i < 95 ? String.fromCharCode(32 + i) : (MARKS[i - 95] ?? '');
    g.fillText(ch, ((i % COLS) + 0.5) * w, (Math.floor(i / COLS) + 0.74) * h);
  }
  const levels = 6; // beyond that, neighbours would bleed into each other
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, levels, gl.R8, c.width, c.height);
  // White on black: the red channel is how much of a pixel is covered.
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return t;
}

/** GLSL: where character g sits in the atlas for a corner from 0 to 1, y down. */
export const ATLAS_GLSL = /* glsl */ `
  vec2 atlasUv(int g, vec2 corner) {
    vec2 cell = vec2(float(g % ${COLS}), float(g / ${COLS}));
    // The character uses the middle ${(ASPECT / 0.625).toFixed(3)} of its cell's width.
    vec2 c = vec2((corner.x - .5) * ${(ASPECT / 0.625).toFixed(4)} * 1.06 + .5, corner.y);
    return (cell + c) / vec2(${COLS}., ${ROWS}.);
  }`;
