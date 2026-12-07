#!/usr/bin/env python3
"""Draft the looped y-descender for the monoline wordmark."""
import os

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, "fonts")

W = 91.4          # stem width measured from the font
CUT = 40.0        # flat cut across the right stem


def quicksand(wght=560):
    f = TTFont(os.path.join(FONTS, "quicksand.ttf"))
    return instantiateVariableFont(f, {"wght": wght}, inplace=False, updateFontNames=False)


def replay(ops, glyph_set):
    sp = SVGPathPen(glyph_set)
    for op, args in ops:
        getattr(sp, op)(*args)
    return sp.getCommands()


def truncated_y(f):
    gs = f.getGlyphSet()
    name = f.getBestCmap()[ord("y")]
    pen = RecordingPen()
    gs[name].draw(pen)
    ops = list(pen.value)

    i1 = next(
        i for i, (op, a) in enumerate(ops)
        if op == "lineTo" and abs(a[0][0] - 507) < 1 and abs(a[0][1] - 49) < 1
    )
    i2 = next(
        i for i, (op, a) in enumerate(ops)
        if op == "qCurveTo" and abs(a[-1][0] - 415.6) < 1 and abs(a[-1][1] - 46.4) < 1
    )
    assert i2 > i1, (i1, i2)
    replacement = [("lineTo", ((507.0, CUT),)), ("lineTo", ((415.6, CUT),))]
    ops = ops[:i1] + replacement + ops[i2 + 1:]
    return replay(ops, gs), gs, name


def catmull_rom(points, tension=1.0):
    pts = [points[0]] + list(points) + [points[-1]]
    d = [f"M{pts[1][0]:.1f} {pts[1][1]:.1f}"]
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6 * tension, p1[1] + (p2[1] - p0[1]) / 6 * tension)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6 * tension, p2[1] - (p3[1] - p1[1]) / 6 * tension)
        d.append(
            f"C{c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p2[0]:.1f} {p2[1]:.1f}"
        )
    return "".join(d)


VARIANTS = {
    "H1 hook up": [
        (461, 170), (461, 30), (455, -90), (440, -180), (405, -235),
        (352, -258), (295, -240), (262, -196),
    ],
    "H2 hook rises": [
        (461, 170), (461, 30), (455, -90), (440, -180), (405, -240),
        (348, -268), (288, -248), (262, -196), (285, -155), (330, -142),
    ],
    "H3 near loop": [
        (461, 170), (461, 30), (455, -90), (440, -190), (402, -258),
        (338, -282), (280, -250), (268, -196), (300, -155), (352, -148),
    ],
    "G2 open loop": [
        (461, 170), (461, 10), (452, -110), (432, -210), (392, -290),
        (330, -310), (272, -275), (268, -212), (312, -172), (368, -178),
    ],
}


def build_sheet():
    f = quicksand()
    ypath, gs, name = truncated_y(f)
    bp = BoundsPen(gs)
    gs[name].draw(bp)
    gx0, gy0, gx1, gy1 = bp.bounds

    cards = []
    for label, pts in VARIANTS.items():
        xs = [p[0] for p in pts] + [gx0, gx1]
        ys = [p[1] for p in pts] + [gy0, gy1]
        pad = 40
        vb = (
            f"{min(xs)-pad:.0f} {-max(ys)-pad:.0f} "
            f"{(max(xs)-min(xs))+2*pad:.0f} {(max(ys)-min(ys))+2*pad:.0f}"
        )
        body = (
            f'<g transform="scale(1 -1)">'
            f'<path d="{ypath}" fill="currentColor"/>'
            f'<path d="{catmull_rom(pts)}" fill="none" stroke="currentColor" '
            f'stroke-width="{W}" stroke-linecap="round" stroke-linejoin="round"/>'
            f"</g>"
        )
        cards.append(
            f'<section><h2>{label}</h2>'
            f'<div class="stage" style="--h:250px">'
            f'<svg viewBox="{vb}" style="color:#f1f0e8">{body}</svg></div>'
            f'<div class="row">'
            f'<div class="stage sm" style="--h:64px"><svg viewBox="{vb}" style="color:#f1f0e8">{body}</svg></div>'
            f'<div class="stage sm" style="--h:34px"><svg viewBox="{vb}" style="color:#f1f0e8">{body}</svg></div>'
            f"</div></section>"
        )

    html = f"""<!doctype html><html><head><meta charset="utf-8"><title>y loop</title>
<style>
*{{box-sizing:border-box}}
body{{margin:0;background:#0b0d0c;color:#f1f0e8;font-family:ui-monospace,monospace;padding:26px 30px 60px}}
h1{{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#96958f;margin:0 0 18px;font-weight:500}}
section{{border:1px solid #2a2b28;background:#111512;margin-bottom:14px;padding:16px 20px}}
h2{{font:500 10px/1.4 ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:#96958f;margin:0 0 10px}}
svg{{display:block;height:var(--h);width:auto}}
.stage{{display:flex;align-items:center;background:#0b0d0c;border:1px solid #241f1e;padding:10px 14px}}
.row{{display:flex;gap:8px;margin-top:8px}}
.row .stage{{flex:1}}
</style></head><body><h1>y descender — loop drafts</h1>{''.join(cards)}</body></html>"""
    with open(os.path.join(HERE, "y-loop.html"), "w", encoding="utf-8") as fh:
        fh.write(html)
    print("wrote y-loop.html")


if __name__ == "__main__":
    build_sheet()
