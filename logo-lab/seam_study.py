#!/usr/bin/env python3
"""Huge render of the k-S seam with each glyph tinted separately."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from build_mark import load_font, shape, PIN

font = load_font(PIN)
items, upem = shape(font, "kS")
k, S = items

gap = 60.0
Sx = (k["bounds"][2] - k["bounds"][0]) + gap - S["bounds"][0]
# k origin already 0 offset by build? shape gives x from 0, with bounds lsb
kx = 0.0
sx = kx + k["bounds"][2] + gap - S["bounds"][0]

min_x = min(kx + k["bounds"][0], sx + S["bounds"][0])
max_x = max(kx + k["bounds"][2], sx + S["bounds"][2])
pad = 40
vb_x, vb_y = min_x - pad, -1503 - pad
vb_w, vb_h = (max_x - min_x) + 2 * pad, 1503 + 27 + 2 * pad

svg = (
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb_x} {vb_y} {vb_w} {vb_h}" '
    f'width="900" style="background:#f1f0e8">'
    f'<line x1="{vb_x}" y1="0" x2="{vb_x+vb_w}" y2="0" stroke="#e2554f" stroke-width="4"/>'
    + "".join(
        f'<line x1="{vb_x}" y1="{-y}" x2="{vb_x+vb_w}" y2="{-y}" stroke="#e2554f" stroke-width="4" stroke-dasharray="18 12" opacity=".55"/>'
        for y in (1400, 911)
    )
    + f'<g transform="scale(1 -1)"><g transform="translate({kx} 0)" fill="#0b0d0c"><path d="{k["d"]}"/></g>'
    f'<g transform="translate({sx} 0)" fill="#1f6b7a"><path d="{S["d"]}"/></g></g></svg>'
)
with open(os.path.join(HERE, "seam-study.html"), "w", encoding="utf-8") as fh:
    fh.write(f'<!doctype html><html><body style="margin:0">{svg}</body></html>')
print("k right edge", k["bounds"][2], "S left", S["bounds"][0], "gap", gap, "sx", sx)
