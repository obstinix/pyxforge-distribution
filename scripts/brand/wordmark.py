"""Draws the site's wordmark, PYXFORGE in Big Shoulders Stencil (OFL, beside this file), as one
SVG path in src/assets/brand/wordmark.svg, so the logo never waits for a font.

    python scripts/brand/wordmark.py

Stencil letters, like the marking stamped on a tool. Weight and optical size are fixed below.
"""
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

HERE = Path(__file__).parent
OUT = HERE.parent.parent / "src" / "assets" / "brand" / "wordmark.svg"
TEXT = "PYXFORGE"
AXES = {"wght": 800, "opsz": 72}
TRACK = 0.035  # extra space between letters, as a share of the em

font = instantiateVariableFont(TTFont(HERE / "BigShouldersStencil[opsz,wght].ttf"), AXES)
glyphs = font.getGlyphSet()
cmap = font.getBestCmap()
upm = font["head"].unitsPerEm
cap = font["OS/2"].sCapHeight

pen = SVGPathPen(glyphs, ntos=lambda v: str(round(v)))
x = 0
for ch in TEXT:
    name = cmap[ord(ch)]
    # flip y so the caps sit on the baseline at y = cap height
    glyphs[name].draw(TransformPen(pen, (1, 0, 0, -1, x, cap)))
    x += glyphs[name].width + TRACK * upm
width = round(x - TRACK * upm)

d = pen.getCommands()
OUT.write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {cap}"><path fill="#f0ebe1" d="{d}"/></svg>\n',
    encoding="utf-8",
)
print(f"{OUT.relative_to(HERE.parent.parent)}: {width} x {cap}")
