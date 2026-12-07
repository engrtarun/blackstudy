#!/usr/bin/env python3
"""Rebuild the y descender as a true elliptical loop.

The previous tail was a Catmull-Rom spline through hand-placed anchors: it
pinched at the crossing, so the counter filled in and the loop read as a knot.

Here the loop is an actual ellipse. The descender runs straight down the stem
centre to the ellipse's rightmost point, where the vertical is tangent to the
ellipse, then wraps around it. Tangency is exact, so the join has no kink, and
the counter radius is simply `ry - stroke/2` — a number we can check instead of
squinting at.
"""
import math
import os
import re
import sys

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from build_mark import shape, place
from build_loop import truncated_y, W

FONTS = os.path.join(HERE, "fonts")
TEXT = "BlackStudy"

STEM_X = 461.3     # centre of the y's right stem
TOP_Y = 170.0      # where the tail stroke picks up inside the stem


def qfont(wght=560):
    f = TTFont(os.path.join(FONTS, "quicksand.ttf"))
    return instantiateVariableFont(f, {"wght": wght}, inplace=False, updateFontNames=False)


def _pt(cx, cy, rx, ry, a):
    return (cx + rx * math.cos(a), cy + ry * math.sin(a))


def round_numbers(d, nd=1):
    """Round every number in a path so it matches the shaped glyphs' precision."""

    def fmt(m):
        s = f"{float(m.group()):.{nd}f}"
        if "." in s:
            s = s.rstrip("0").rstrip(".")
        return s

    return re.sub(r"-?\d+\.?\d*(?:[eE][-+]?\d+)?", fmt, d)


def _dpt(rx, ry, a):
    return (-rx * math.sin(a), ry * math.cos(a))


def tail_path(rx, ry, cy, stop_deg, cx=None):
    """Straight descender + elliptical loop, as one stroked centreline."""
    if cx is None:
        cx = STEM_X - rx
    d = [f"M{STEM_X:.1f} {TOP_Y:.1f}", f"L{STEM_X:.1f} {cy:.1f}"]

    a0 = 0.0
    a1 = math.radians(stop_deg)
    span = a1 - a0
    segs = max(1, math.ceil(abs(span) / (math.pi / 2)))
    step = span / segs
    k = 4.0 / 3.0 * math.tan(step / 4.0)

    for i in range(segs):
        s = a0 + i * step
        e = s + step
        p0 = _pt(cx, cy, rx, ry, s)
        p3 = _pt(cx, cy, rx, ry, e)
        d0 = _dpt(rx, ry, s)
        d3 = _dpt(rx, ry, e)
        c1 = (p0[0] + k * d0[0], p0[1] + k * d0[1])
        c2 = (p3[0] - k * d3[0], p3[1] - k * d3[1])
        d.append(
            f"C{c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p3[0]:.1f} {p3[1]:.1f}"
        )
    return "".join(d)


def tail_bounds(rx, ry, cy, stop_deg):
    """Ink bounds of the stroked tail (centreline sampled densely)."""
    xs, ys = [STEM_X], [TOP_Y]
    steps = 720
    a1 = math.radians(stop_deg)
    for i in range(steps + 1):
        a = a1 * i / steps
        x = STEM_X - rx + rx * math.cos(a) if False else (STEM_X - rx) + rx * math.cos(a)
        y = cy + ry * math.sin(a)
        xs.append(x)
        ys.append(y)
    xs += [STEM_X, STEM_X]
    ys += [cy, TOP_Y]
    h = W / 2
    return (min(xs) - h, min(ys) - h, max(xs) + h, max(ys) + h)


def build(cfg, gaps):
    f = qfont(560)
    items, upem = shape(f, text=TEXT, precision=0)
    ypath, gs, _ = truncated_y(f)

    d = tail_path(cfg["rx"], cfg["ry"], cfg["cy"], cfg["stop"])
    bx0, by0, bx1, by1 = tail_bounds(cfg["rx"], cfg["ry"], cfg["cy"], cfg["stop"])

    yitem = items[-1]
    yitem["d"] = round_numbers(ypath)
    yitem["bounds"] = (
        min(bx0, yitem["bounds"][0]),
        min(by0, yitem["bounds"][1]),
        max(bx1, yitem["bounds"][2]),
        max(by1, yitem["bounds"][3]),
    )

    placed = place(items, gaps)
    y = placed[-1]

    paths = "".join(
        f'<path transform="translate({it["px"]:.0f} 0)" d="{it["d"]}"/>'
        for it in placed
        if it["d"]
    )
    tail = (
        f'<path transform="translate({y["px"]:.0f} 0)" d="{d}" fill="none" '
        f'stroke="currentColor" stroke-width="{W}" stroke-linecap="round" '
        f'stroke-linejoin="round"/>'
    )

    min_x = min(it["px"] + it["bounds"][0] for it in placed)
    max_x = max(it["px"] + it["bounds"][2] for it in placed)
    min_y = min(it["bounds"][1] for it in placed)
    max_y = max(it["bounds"][3] for it in placed)
    pad = 18
    vb = (
        round(min_x - pad),
        round(-max_y - pad),
        round((max_x - min_x) + 2 * pad),
        round((max_y - min_y) + 2 * pad),
    )
    return {
        "paths": paths,
        "tail": tail,
        "vb": vb,
        "aspect": vb[2] / vb[3],
        "cap": 700 / (max_y - min_y),
        "counter": cfg["ry"] - W / 2,
        "descender": abs(min_y),
    }


def compose(out):
    return (
        f'<svg viewBox="{" ".join(str(v) for v in out["vb"])}" fill="currentColor">'
        f'<g transform="scale(1 -1)">{out["paths"]}{out["tail"]}</g></svg>'
    )


GAPS = {
    "_default": 44,
    ("B", "l"): 30,
    ("l", "a"): 42,
    ("a", "c"): 40,
    ("c", "k"): 46,
    ("k", "S"): 58,
    ("S", "t"): 40,
    ("t", "u"): 44,
    ("u", "d"): 40,
    ("d", "y"): 42,
}

VARIANTS = [
    ("G1 150/120 stop255", {"rx": 150, "ry": 120, "cy": -150, "stop": -255}),
    ("G2 150/120 stop270", {"rx": 150, "ry": 120, "cy": -150, "stop": -270}),
    ("G3 150/120 stop285", {"rx": 150, "ry": 120, "cy": -150, "stop": -285}),
    ("G4 175/125 stop270", {"rx": 175, "ry": 125, "cy": -150, "stop": -270}),
    ("G5 130/130 stop270", {"rx": 130, "ry": 130, "cy": -155, "stop": -270}),
    ("G6 170/115 stop262", {"rx": 170, "ry": 115, "cy": -145, "stop": -262}),
]


def main():
    cards = []
    for label, cfg in VARIANTS:
        out = build(cfg, GAPS)
        svg = compose(out)
        cards.append(
            f'<section><h2>{label}'
            f"<span>aspect {out['aspect']:.2f} · cap {out['cap']*100:.0f}% · "
            f"counter {out['counter']:.0f}</span></h2>"
            f'<div class="stage" style="--h:130px">{svg}</div>'
            f'<div class="rows">'
            f'<div class="stage sm" style="--h:30px">{svg}</div>'
            f'<div class="stage sm" style="--h:26px">{svg}</div>'
            f'<div class="stage sm" style="--h:22px">{svg}</div>'
            f"</div></section>"
        )

    html = f"""<!doctype html><html><head><meta charset="utf-8"><title>y arc</title>
<style>
*{{box-sizing:border-box}}
body{{margin:0;background:#0b0d0c;color:#f1f0e8;font-family:ui-monospace,monospace;padding:26px 30px 60px}}
h1{{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#96958f;margin:0 0 18px;font-weight:500}}
section{{border:1px solid #2a2b28;background:#111512;margin-bottom:14px;padding:16px 20px}}
h2{{font:500 10px/1.4 ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:#96958f;margin:0 0 10px;display:flex;justify-content:space-between}}
h2 span{{color:#585b55;text-transform:none;letter-spacing:0}}
svg{{display:block;height:var(--h);width:auto;color:#f1f0e8}}
.stage{{display:flex;align-items:center;background:#0b0d0c;border:1px solid #241f1e;padding:10px 14px}}
.rows{{display:flex;gap:8px;margin-top:8px}}
.rows .stage{{flex:1}}
</style></head><body><h1>y descender — elliptical loop</h1>{''.join(cards)}</body></html>"""
    with open(os.path.join(HERE, "y-arc.html"), "w", encoding="utf-8") as fh:
        fh.write(html)
    print("wrote y-arc.html")


if __name__ == "__main__":
    main()
