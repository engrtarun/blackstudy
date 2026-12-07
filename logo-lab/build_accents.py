#!/usr/bin/env python3
"""Refine the swash + accent for the BlackStudy wordmark."""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from build_type import FONTS, shape
from build_wordmark import base_pieces, ribbon, LIME, TEXT, SEAM_INDEX

IVORY = "#f1f0e8"


def build(swash="refined", dot="circle", dot_size=48, seam_extra=26, width_axis=100, end_mode="seam"):
    pieces = base_pieces(seam_extra=seam_extra, width_axis=width_axis)
    paths = "".join(
        f'<path transform="translate({p["x"]:.2f} 0)" d="{p["d"]}"/>'
        for p in pieces
        if p["d"]
    )

    y_x = pieces[-1]["x"]
    cut_x = y_x + 57
    s_x = pieces[SEAM_INDEX]["x"]
    end_x = {"seam": s_x - 28, "short": y_x - 210, "underS": s_x + 40}[end_mode]

    swash_path = ""
    accent = ""
    end = None

    if swash == "refined":
        centerline = ((cut_x - 22, -40), (4400, -30), (3700, -118), (end_x, -74))
        d, end = ribbon(centerline, 150, 14, exponent=2.1)
        swash_path = f'<path d="{d}"/>'
    elif swash == "soft":
        centerline = ((cut_x - 22, -38), (4350, -46), (3800, -105), (end_x, -80))
        d, end = ribbon(centerline, 150, 22, exponent=1.6)
        swash_path = f'<path d="{d}"/>'
    elif swash == "flick":
        # curl up into the seam, like a pen lifting toward the S
        centerline = ((cut_x - 22, -40), (4400, -20), (3720, -120), (end_x, -36))
        d, end = ribbon(centerline, 150, 10, exponent=2.2)
        swash_path = f'<path d="{d}"/>'

    if dot == "circle" and end:
        accent = f'<circle cx="{end[0]:.1f}" cy="{end[1]:.1f}" r="{dot_size}" fill="{LIME}"/>'
    elif dot == "square" and end:
        s = dot_size
        accent = (
            f'<rect x="{end[0]-s/2:.1f}" y="{end[1]-s/2:.1f}" width="{s}" height="{s}" '
            f'rx="{s*0.22:.1f}" fill="{LIME}"/>'
        )
    elif dot == "period":
        px = pieces[-1]["x"] + 539 + 22
        accent = f'<rect x="{px}" y="-8" width="{dot_size*1.15:.0f}" height="{dot_size*1.15:.0f}" rx="{dot_size*0.2:.0f}" fill="{LIME}"/>'
    elif dot == "counter":
        accent = f'<circle cx="304" cy="458" r="{dot_size}" fill="{LIME}"/>'

    pad = 10
    vb_x = -pad
    vb_y = -700 - pad
    vb_w = (pieces[-1]["x"] + 539) + 2 * pad
    if dot == "period":
        vb_w += 90
    vb_h = 856 + 2 * pad

    return f"""<svg viewBox="{vb_x:.0f} {vb_y:.0f} {vb_w:.0f} {vb_h:.0f}" fill="currentColor" role="img" aria-label="BlackStudy">
<g transform="scale(1 -1)">{paths}{swash_path}{accent}</g>
</svg>"""


VARIANTS = [
    ("A  refined swash · round stop", dict(swash="refined", dot="circle", dot_size=46)),
    ("B  refined swash · square stop", dict(swash="refined", dot="square", dot_size=72)),
    ("C  soft swash · no stop", dict(swash="soft", dot="none")),
    ("D  flick swash · round stop", dict(swash="flick", dot="circle", dot_size=42)),
    ("E  no swash · lime period after y", dict(swash="none", dot="period", dot_size=54)),
    ("F  no swash · lime counter in B", dict(swash="none", dot="counter", dot_size=34)),
    ("G  refined swash, tight seam", dict(swash="refined", dot="circle", dot_size=46, seam_extra=0)),
    ("H  base only (control)", dict(swash="none", dot="none")),
]


def main():
    cards = []
    for label, kwargs in VARIANTS:
        svg = build(**kwargs)
        cards.append(
            f'<section><h2>{label}</h2>'
            f'<div class="stage ink" style="--h:150px">{svg}</div>'
            f'<div class="stage ink small" style="--h:26px">{svg}</div>'
            f'<div class="stage ink small" style="--h:22px">{svg}</div>'
            f'<div class="stage ink small" style="--h:18px">{svg}</div>'
            f'<div class="stage paper small" style="--h:22px">{svg}</div>'
            f"</section>"
        )

    html = f"""<!doctype html><html><head><meta charset="utf-8">
<title>BlackStudy accent studies</title>
<style>
:root{{color-scheme:dark}}
*{{box-sizing:border-box}}
body{{margin:0;background:#0b0d0c;color:#f1f0e8;font-family:ui-monospace,monospace;padding:34px 38px 80px}}
h1{{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#96958f;font-weight:500;margin:0 0 26px}}
section{{border:1px solid #2a2b28;background:#111512;margin-bottom:20px;padding:22px 26px 20px}}
h2{{font:500 11px/1.4 ui-monospace,monospace;letter-spacing:.09em;text-transform:uppercase;color:#96958f;margin:0 0 16px}}
svg{{display:block;height:var(--h);width:auto;max-width:100%;color:#f1f0e8}}
.stage{{display:flex;align-items:center;min-height:calc(var(--h) + 26px);border:1px solid #2a2b28;border-radius:2px;padding:12px 16px;margin-bottom:8px;background:#0b0d0c}}
.stage.paper{{background:#f1f0e8}}
.stage.paper svg{{color:#0b0d0c}}
.stage.small{{padding:10px 14px}}
</style></head><body><h1>BlackStudy — accent studies</h1>{''.join(cards)}</body></html>"""
    with open(os.path.join(HERE, "accent-studies.html"), "w", encoding="utf-8") as f:
        f.write(html)
    print("wrote accent-studies.html")


if __name__ == "__main__":
    main()
