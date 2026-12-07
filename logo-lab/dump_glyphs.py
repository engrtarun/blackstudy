import io
import os
import sys

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, "fonts")

font = TTFont(os.path.join(FONTS, "bricolage.ttf"))
font = instantiateVariableFont(
    font, {"wght": 800, "opsz": 96, "wdth": 100}, inplace=False, updateFontNames=False
)
gs = font.getGlyphSet()
for name in ["k", "s", "y", "t", "a", "b", "l", "c", "u", "d"]:
    pen = SVGPathPen(gs)
    gs[name].draw(pen)
    print(f"--- {name} ---")
    print(pen.getCommands())
    print()
