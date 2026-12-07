#!/usr/bin/env python3
"""Large annotated sheet for the Bricolage skeleton."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from build_type import FONTS, shape

pieces, (min_x, min_y, max_x, max_y), upem, width = shape(
    os.path.join(FONTS, "bricolage.ttf"),
    {"wght": 800, "opsz": 96, "wdth": 100},
    tracking=0.0,
)

pad = 120
vb_x = min_x - pad
vb_y = -max_y - pad
vb_w = (max_x - min_x) + pad * 2
vb_h = (max_y - min_y) + pad * 2

paths = []
for p in pieces:
    if p["d"]:
        paths.append(
            f'<path transform="translate({p["x"]:.2f} 0) scale(1 -1)" d="{p["d"]}"/>'
        )

guides = []
for y, label in [(0, "baseline"), (542, "x-height"), (700, "ascender"), (-156, "descender")]:
    sy = -y
    guides.append(
        f'<line x1="{vb_x}" y1="{sy}" x2="{vb_x+vb_w}" y2="{sy}" stroke="#e2554f" stroke-width="3" stroke-dasharray="14 10"/>'
    )
    guides.append(
        f'<text x="{vb_x+16}" y="{sy-14}" fill="#e2554f" font-size="28" font-family="monospace">{label}</text>'
    )
for p, ch in zip(pieces, "blackstudy"):
    guides.append(
        f'<text x="{p["x"]+8:.0f}" y="{vb_y+52}" fill="#5a7a9a" font-size="26" font-family="monospace">{ch} {p["x"]:.0f}</text>'
    )

svg = (
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb_x} {vb_y} {vb_w} {vb_h}" width="2200">'
    f'<rect x="{vb_x}" y="{vb_y}" width="{vb_w}" height="{vb_h}" fill="#f1f0e8"/>'
    + "".join(guides)
    + '<g fill="#0b0d0c">' + "".join(paths) + "</g>"
    + "</svg>"
)

html = f"""<!doctype html><html><body style="margin:0;background:#111">{svg}</body></html>"""
with open(os.path.join(HERE, "bricolage-skeleton.html"), "w", encoding="utf-8") as f:
    f.write(html)
print("wrote bricolage-skeleton.html", vb_x, vb_y, vb_w, vb_h)
