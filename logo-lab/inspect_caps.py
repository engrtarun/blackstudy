import io
import os

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, "fonts")

for wdth in (100, 88):
    print(f"===== width {wdth} =====")
    font = TTFont(os.path.join(FONTS, "bricolage.ttf"))
    font = instantiateVariableFont(
        font, {"wght": 800, "opsz": 96, "wdth": wdth}, inplace=False, updateFontNames=False
    )
    gs = font.getGlyphSet()
    cmap = font.getBestCmap()
    for ch in "BlackStudy":
        name = cmap[ord(ch)]
        g = gs[name]
        pen = BoundsPen(gs)
        g.draw(pen)
        print(ch, name, "adv", font["hmtx"][name][0], "bounds", pen.bounds)
    # dump B S shapes
    if wdth == 100:
        for ch in "BSk y".replace(" ", ""):
            name = cmap[ord(ch)]
            pen = SVGPathPen(gs)
            gs[name].draw(pen)
            print(f"--- {ch} ---")
            print(pen.getCommands())
    print()
