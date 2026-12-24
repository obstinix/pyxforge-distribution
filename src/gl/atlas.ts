// The site's characters as a texture with two layers: one in the face of each theme. A character is
// a number from 0: printable ASCII first, then a few marks.
export const COLS = 16;
export const ROWS = 7;
const MARKS = '─│·●■▸×┼░▒▓█';
/** The width of a character cell as a share of its height, in both faces. */
export const ASPECT = 0.465;

export const glyph = (ch: string): number => {
  const c = ch.charCodeAt(0);
  if (c >= 32 && c < 127) return c - 32;
  const m = MARKS.indexOf(ch);
  return m < 0 ? 0 : 95 + m;
};

export const FACES = ['PF Source', 'PF Binary'] as const;

export async function atlas(gl: WebGL2RenderingContext, weight = 500): Promise<WebGLTexture> {
  // Big enough for a name at 60 px on a sharp screen; mipmaps do the rest.
  const h = Math.min(144, Math.floor(gl.getParameter(gl.MAX_TEXTURE_SIZE) / ROWS));
  const w = Math.round(h * 0.625);
  const px = h * 0.75;
  await Promise.all(FACES.map((f) => document.fonts.load(`${weight} ${px}px "${f}"`)));
  const c = document.createElement('canvas');
  c.width = w * COLS;
  c.height = h * ROWS;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#fff';
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
  const levels = 6; // beyond that, neighbours would bleed into each other
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.R8, c.width, c.height, 2);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  FACES.forEach((face, layer) => {
    g.clearRect(0, 0, c.width, c.height);
    g.font = `${weight} ${px}px "${face}", monospace`;
    for (let i = 0; i < COLS * ROWS; i++) {
      const ch = i < 95 ? String.fromCharCode(32 + i) : (MARKS[i - 95] ?? '');
      g.fillText(ch, ((i % COLS) + 0.5) * w, (Math.floor(i / COLS) + 0.74) * h);
    }
    const px4 = g.getImageData(0, 0, c.width, c.height).data;
    const one = new Uint8Array(c.width * c.height);
    for (let i = 0; i < one.length; i++) one[i] = px4[i * 4 + 3];
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, c.width, c.height, 1, gl.RED, gl.UNSIGNED_BYTE, one);
  });
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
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
