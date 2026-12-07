#!/usr/bin/env python3
"""Draft the bespoke BlackStudy wordmark.

Skeleton: Bricolage Grotesque 800 (OFL), outlined, spaced by hand.
Signature: the y descender continues as a tapered pen swash under
"Study" and lands on a lime full stop at the Black|Study seam.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from build_type import FONTS, shape

LIME = "#c8f169"
TEXT = "BlackStudy"
SEAM_INDEX = TEXT.index("S")

TRACKING = 6 / 1000


def cubic(p0, p1, p2, p3, t):
    mt = 1 - t
    x = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
    y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
    dx = (
        3 * mt**2 * (p1[0] - p0[0])
        + 6 * mt * t * (p2[0] - p1[0])
        + 3 * t**2 * (p3[0] - p2[0])
    )
    dy = (
        3 * mt**2 * (p1[1] - p0[1])
        + 6 * mt * t * (p2[1] - p1[1])
        + 3 * t**2 * (p3[1] - p2[1])
    )
    return (x, y), (dx, dy)


def ribbon(centerline, w0, w1, exponent=1.35, steps=96):
    top, bottom = [], []
    for i in range(steps + 1):
        t = i / steps
        (x, y), (dx, dy) = cubic(*centerline, t)
        length = math.hypot(dx, dy) or 1
        nx, ny = dy / length, -dx / length
        w = w1 + (w0 - w1) * (1 - t) ** exponent
        top.append((x + nx * w / 2, y + ny * w / 2))
        bottom.append((x - nx * w / 2, y - ny * w / 2))

    def pts(seq):
        return " L".join(f"{x:.1f} {y:.1f}" for x, y in seq)

    return f"M{pts(top)} L{pts(list(reversed(bottom)))} Z", cubic(*centerline, 1)[0]


def base_pieces(seam_extra=0, width_axis=100):
    pieces, bounds, upem, width = shape(
        os.path.join(FONTS, "bricolage.ttf"),
        {"wght": 800, "opsz": 96, "wdth": width_axis},
        text=TEXT,
        tracking=TRACKING,
    )
    if seam_extra:
        for piece in pieces[SEAM_INDEX:]:
            piece["x"] += seam_extra
    return pieces


def build(swash="seam", dot_r=52, seam_extra=0, width_axis=100, dot_at="seam", lime_only_dot=True):
    pieces = base_pieces(seam_extra=seam_extra, width_axis=width_axis)
    paths = "".join(
        f'<path transform="translate({p["x"]:.2f} 0)" d="{p["d"]}"/>'
        for p in pieces
        if p["d"]
    )

    y_x = pieces[-1]["x"]
    cut_x = y_x + 57
    s_x = pieces[SEAM_INDEX]["x"]
    end_x = s_x - 34 if dot_at == "seam" else pieces[-1]["x"] + 522 + 40

    swash_path = ""
    dot = ""
    end = (0, 0)
    if swash == "seam":
        centerline = ((cut_x - 19, -25), (4300, -58), (3400, -84), (end_x, -62))
        d, end = ribbon(centerline, 162, 30, exponent=1.35)
        swash_path = f'<path d="{d}"/>'
    elif swash == "short":
        centerline = ((cut_x - 19, -25), (4600, -58), (4050, -86), (end_x, -64))
        d, end = ribbon(centerline, 162, 34, exponent=1.15)
        swash_path = f'<path d="{d}"/>'
    elif swash == "none":
        end = (s_x - 34, -62) if dot_at == "seam" else (pieces[-1]["x"] + 522, 60)

    if dot_r:
        dot = f'<circle cx="{end[0]:.1f}" cy="{end[1]:.1f}" r="{dot_r}" fill="{LIME}"/>'

    pad = 10
    vb_x = -pad
    vb_y = -700 - pad
    vb_w = (pieces[-1]["x"] + 539) + 2 * pad
    vb_h = 856 + 2 * pad

    return f"""<svg viewBox="{vb_x:.0f} {vb_y:.0f} {vb_w:.0f} {vb_h:.0f}" fill="currentColor" role="img" aria-label="BlackStudy">
<g transform="scale(1 -1)">{paths}{swash_path}{dot}</g>
</svg>"""


VARIANTS = [
    ("1  swash → seam + lime stop", dict(swash="seam", dot_r=54, seam_extra=26)),
    ("2  swash → seam, no dot", dict(swash="seam", dot_r=0, seam_extra=26)),
    ("3  tight seam, no swash + stop", dict(swash="none", dot_r=54, seam_extra=0, dot_at="end")),
    ("4  narrow base + swash", dict(swash="seam", dot_r=54, seam_extra=20, width_axis=88)),
    ("5  loose seam (60u)", dict(swash="seam", dot_r=54, seam_extra=60)),
    ("6  baseline skeleton (control)", dict(swash="none", dot_r=0, seam_extra=26)),
]


def main():
    cards = []
    for label, kwargs in VARIANTS:
        svg = build(**kwargs)
        sizes = "".join(
            f'<div class="stage ink" style="--logo-h:{h}px">{svg}</div>' for h in (72, 32, 22, 18)
        )
        cards.append(
            f'<section><h2>{label}</h2>{sizes}'
            f'<div class="stage paper" style="--logo-h:22px">{svg}</div></section>'
        )

    html = f"""<!doctype html><html><head><meta charset="utf-8">
<title>BlackStudy wordmark drafts</title>
<style>
:root{{color-scheme:dark}}
*{{box-sizing:border-box}}
body{{margin:0;background:#0b0d0c;color:#f1f0e8;font-family:ui-monospace,monospace;padding:36px 40px 88px}}
h1{{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#96958f;font-weight:500;margin:0 0 30px}}
section{{border:1px solid #2a2b28;background:#111512;margin-bottom:22px;padding:24px 28px 22px}}
h2{{font:500 11px/1.4 ui-monospace,monospace;letter-spacing:.09em;text-transform:uppercase;color:#96958f;margin:0 0 18px}}
svg{{display:block;height:var(--logo-h);width:auto;max-width:100%;color:#f1f0e8}}
.stage{{display:flex;align-items:center;min-height:calc(var(--logo-h) + 30px);border:1px solid #2a2b28;border-radius:2px;padding:14px 18px;margin-bottom:10px;background:#0b0d0c}}
.stage.paper{{background:#f1f0e8}}
.stage.paper svg{{color:#0b0d0c}}
</style></head><body><h1>BlackStudy — bespoke wordmark drafts (B + S caps)</h1>{''.join(cards)}</body></html>"""

    with open(os.path.join(HERE, "wordmark-drafts.html"), "w", encoding="utf-8") as f:
        f.write(html)
    print("wrote wordmark-drafts.html")


if __name__ == "__main__":
    main()
