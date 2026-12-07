#!/usr/bin/env python3
"""Structured contour dump + huge render of Fraunces 'y'."""
import os

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.boundsPen import BoundsPen

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, "fonts")


def font():
    f = TTFont(os.path.join(FONTS, "fraunces-roman.ttf"))
    return instantiateVariableFont(
        f, {"wght": 800, "opsz": 144, "SOFT": 0, "WONK": 1}, inplace=False, updateFontNames=False
    )


f = font()
gs = f.getGlyphSet()
cmap = f.getBestCmap()

for ch in ["y"]:
    glyph = gs[cmap[ord(ch)]]
    pen = RecordingPen()
    glyph.draw(pen)
    print(f"=== {ch} : {len(pen.value)} ops ===")
    contour = 0
    for op, args in pen.value:
        if op == "moveTo":
            contour += 1
            print(f"[contour {contour}]")
        if op == "closePath":
            print("  close")
            continue
        pts = " ".join(f"({p[0]:.0f},{p[1]:.0f})" for p in args)
        print(f"  {op:10} {pts}")

# huge render of y with guides
from fontTools.pens.svgPathPen import SVGPathPen
name = cmap[ord("y")]
sp = SVGPathPen(gs)
gs[name].draw(sp)
d = sp.getCommands()
bp = BoundsPen(gs)
gs[name].draw(bp)
print("bounds", bp.bounds)

x0, y0, x1, y1 = bp.bounds
pad = 200
vb_x, vb_y = x0 - pad, -y1 - pad
vb_w = (x1 - x0) + pad * 2
vb_h = (y1 - y0) + pad * 2
guides = []
for y, label in [(0, "baseline"), (911, "x-height"), (1400, "cap")]:
    guides.append(
        f'<line x1="{vb_x}" y1="{-y}" x2="{vb_x+vb_w}" y2="{-y}" stroke="#e2554f" stroke-width="6" stroke-dasharray="26 18"/>'
        f'<text x="{vb_x+20}" y="{-y-18}" fill="#e2554f" font-size="44" font-family="monospace">{label}</text>'
    )
svg = (
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb_x} {vb_y} {vb_w} {vb_h}" width="1100" '
    f'style="background:#f1f0e8">' + "".join(guides) +
    f'<g transform="scale(1 -1)" fill="#0b0d0c"><path d="{d}"/></g></svg>'
)
with open(os.path.join(HERE, "y-study.html"), "w", encoding="utf-8") as fh:
    fh.write(f'<!doctype html><html><body style="margin:0">{svg}</body></html>')
print("wrote y-study.html")
