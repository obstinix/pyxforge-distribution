"""Draws the site's wordmark, PyxForge in Bodoni Moda Italic (OFL, beside this file), as one SVG
path in src/assets/brand/wordmark.svg, so the logo never waits for a font.

    python scripts/brand/wordmark.py

A hairline Didone italic: the one place the site signs its name. Weight and optical size are fixed
below; the hero and headings use other faces.
"""
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

HERE = Path(__file__).parent
OUT = HERE.parent.parent / "src" / "assets" / "brand" / "wordmark.svg"
TEXT = "PyxForge"
AXES = {"wght": 600, "opsz": 96}
TRACK = -0.01  # a touch tighter than set, as a share of the em

font = instantiateVariableFont(TTFont(HERE / "BodoniModa-Italic[opsz,wght].ttf"), AXES)
glyphs = font.getGlyphSet()
cmap = font.getBestCmap()
upm = font["head"].unitsPerEm
cap = font["OS/2"].sCapHeight
asc = font["hhea"].ascent
desc = -font["hhea"].descent

# First pass: where the ink actually is, so the box hugs the letters (Didone ascenders and
# descenders reach far past the cap height).
bounds = BoundsPen(glyphs)
x = 0
for ch in TEXT:
    name = cmap[ord(ch)]
    glyphs[name].draw(TransformPen(bounds, (1, 0, 0, -1, x, asc)))
    x += glyphs[name].width + TRACK * upm
x0, y0, x1, y1 = (round(v) for v in bounds.bounds)

pen = SVGPathPen(glyphs, ntos=lambda v: str(round(v)))
x = 0
for ch in TEXT:
    name = cmap[ord(ch)]
    glyphs[name].draw(TransformPen(pen, (1, 0, 0, -1, x - x0, asc - y0)))
    x += glyphs[name].width + TRACK * upm

d = pen.getCommands()
w, h = x1 - x0, y1 - y0
OUT.write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}"><path fill="#f0ebe1" d="{d}"/></svg>\n',
    encoding="utf-8",
)
print(f"{OUT.relative_to(HERE.parent.parent)}: {w} x {h}")
