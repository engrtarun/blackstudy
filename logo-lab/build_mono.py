#!/usr/bin/env python3
"""Build the monoline BlackStudy wordmark: Quicksand skeleton + looped y."""
import os
import sys

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from build_mark import shape, place
from build_loop import truncated_y, catmull_rom, W

FONTS = os.path.join(HERE, "fonts")
TEXT = "BlackStudy"
LIME = "#c8f169"

# descender centreline (font units, y up): down, swing left, curl back right
TAILS = {
    "closed": [
        (461, 170), (461, -110), (452, -200), (420, -282), (350, -352),
        (272, -330), (232, -252), (262, -176), (336, -148), (404, -172),
    ],
    "open30": [
        (461, 170), (461, -110), (452, -200), (420, -282), (350, -352),
        (272, -330), (232, -252), (262, -176), (330, -150), (386, -186),
    ],
    "wide55": [
        (461, 170), (461, -100), (450, -200), (414, -290), (342, -348),
        (262, -330), (218, -255), (250, -178), (322, -152), (372, -200),
    ],
    "wide90": [
        (461, 170), (461, -100), (448, -205), (408, -300), (330, -356),
        (250, -335), (208, -255), (245, -175), (315, -155), (352, -215),
    ],
}


def qfont(wght=560):
    f = TTFont(os.path.join(FONTS, "quicksand.ttf"))
    return instantiateVariableFont(f, {"wght": wght}, inplace=False, updateFontNames=False)


def build(tail_key, gaps, wght=560):
    f = qfont(wght)
    items, upem = shape(f, text=TEXT, precision=0)
    ypath, gs, yname = truncated_y(f)
    pts = TAILS[tail_key]

    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    tip = pts[-1]

    # replace the last glyph (y) with the truncated outline
    yitem = items[-1]
    yitem["d"] = ypath
    yitem["bounds"] = (
        min(min(xs) - W / 2, yitem["bounds"][0]),
        min(min(ys) - W / 2, yitem["bounds"][1]),
        max(max(xs) + W / 2, yitem["bounds"][2]),
        max(max(ys) + W / 2, yitem["bounds"][3]),
    )

    placed = place(items, gaps)
    y = placed[-1]

    paths = "".join(
        f'<path transform="translate({it["px"]:.0f} 0)" d="{it["d"]}"/>'
        for it in placed
        if it["d"]
    )
    tail_d = catmull_rom(pts)
    tail = (
        f'<path transform="translate({y["px"]:.0f} 0)" d="{tail_d}" fill="none" '
        f'stroke="currentColor" stroke-width="{W}" stroke-linecap="round" '
        f'stroke-linejoin="round"/>'
    )
    bead = (
        f'<circle cx="{y["px"] + tip[0]:.0f}" cy="{tip[1]:.1f}" r="{W/2:.1f}" '
        f'fill="{LIME}"/>'
    )

    min_x = min(it["px"] + it["bounds"][0] for it in placed)
    max_x = max(it["px"] + it["bounds"][2] for it in placed)
    min_y = min(it["bounds"][1] for it in placed)
    max_y = max(it["bounds"][3] for it in placed)
    pad = 20
    vb_x = round(min_x - pad)
    vb_y = round(-max_y - pad)
    vb_w = round((max_x - min_x) + 2 * pad)
    vb_h = round((max_y - min_y) + 2 * pad)

    svg = (
        f'<svg viewBox="{vb_x} {vb_y} {vb_w} {vb_h}" fill="currentColor" '
        f'role="img" aria-label="BlackStudy">'
        f'<g transform="scale(1 -1)">{paths}{tail}{bead}</g></svg>'
    )
    return svg, vb_w / vb_h, (vb_x, vb_y, vb_w, vb_h)


if __name__ == "__main__":
    gaps = {"_default": 44, ("k", "S"): 58, ("B", "l"): 30}
    cards = []
    for key in TAILS:
        svg, ratio, vb = build(key, gaps)
        cards.append(
            f'<section><h2>{key}<span>ratio {ratio:.2f}</span></h2>'
            f'<div class="stage" style="--h:150px">{svg}</div>'
            f'<div class="rows">'
            f'<div class="stage sm" style="--h:30px">{svg}</div>'
            f'<div class="stage sm" style="--h:27px">{svg}</div>'
            f'<div class="stage sm" style="--h:22px">{svg}</div>'
            f"</div></section>"
        )

    html = f"""<!doctype html><html><head><meta charset="utf-8"><title>mono mark</title>
<style>
*{{box-sizing:border-box}}
body{{margin:0;background:#0b0d0c;color:#f1f0e8;font-family:ui-monospace,monospace;padding:28px 32px 60px}}
h1{{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#96958f;margin:0 0 20px;font-weight:500}}
section{{border:1px solid #2a2b28;background:#111512;margin-bottom:14px;padding:16px 20px}}
h2{{font:500 10px/1.4 ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:#96958f;margin:0 0 10px;display:flex;justify-content:space-between}}
h2 span{{color:#585b55}}
svg{{display:block;height:var(--h);width:auto;color:#f1f0e8}}
.stage{{display:flex;align-items:center;background:#0b0d0c;border:1px solid #241f1e;padding:10px 14px}}
.rows{{display:flex;gap:8px;margin-top:8px}}
.rows .stage{{flex:1}}
</style></head><body><h1>BlackStudy — monoline mark</h1>{''.join(cards)}</body></html>"""
    with open(os.path.join(HERE, "mono.html"), "w", encoding="utf-8") as fh:
        fh.write(html)
    print("wrote mono.html")
