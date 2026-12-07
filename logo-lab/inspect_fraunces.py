import os

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen

FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fonts")

font = TTFont(os.path.join(FONTS, "fraunces-roman.ttf"))
font = instantiateVariableFont(
    font,
    {"wght": 800, "opsz": 144, "SOFT": 0, "WONK": 1},
    inplace=False,
    updateFontNames=False,
)
gs = font.getGlyphSet()
cmap = font.getBestCmap()

print("upem", font["head"].unitsPerEm)
for ch in "BlackStudy":
    name = cmap[ord(ch)]
    g = gs[name]
    bp = BoundsPen(gs)
    g.draw(bp)
    print(f"{ch:2} {name:6} adv={font['hmtx'][name][0]:5} bounds={bp.bounds}")
print()

for ch in "ySkB":
    name = cmap[ord(ch)]
    pen = SVGPathPen(gs)
    gs[name].draw(pen)
    print(f"--- {ch} ({name}) ---")
    print(pen.getCommands())
    print()
