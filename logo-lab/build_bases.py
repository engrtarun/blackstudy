#!/usr/bin/env python3
"""Compare base letterforms for 'BlackStudy' at logo sizes."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from build_type import FONTS, shape

TEXT = "BlackStudy"

BASES = [
    ("Bricolage 800 / 100", "bricolage.ttf", {"wght": 800, "opsz": 96, "wdth": 100}, -0.006),
    ("Bricolage 700 / 96", "bricolage.ttf", {"wght": 700, "opsz": 96, "wdth": 96}, -0.004),
    ("Fraunces 800 wonk", "fraunces-roman.ttf", {"wght": 800, "opsz": 144, "SOFT": 0, "WONK": 1}, -0.012),
    ("Fraunces 700 wonk soft", "fraunces-roman.ttf", {"wght": 700, "opsz": 144, "SOFT": 60, "WONK": 1}, -0.012),
    ("Fraunces Italic 700", "fraunces-italic.ttf", {"wght": 700, "opsz": 144, "SOFT": 40, "WONK": 1}, -0.008),
    ("Instrument Serif", "instrument-serif.ttf", None, -0.004),
    ("Instrument Serif Italic", "instrument-serif-italic.ttf", None, -0.004),
    ("Newsreader 700", "newsreader-roman.ttf", {"wght": 700, "opsz": 72}, -0.01),
    ("Newsreader Italic 700", "newsreader-italic.ttf", {"wght": 700, "opsz": 72}, -0.006),
]


def svg_for(font_file, axes, tracking):
    pieces, (min_x, min_y, max_x, max_y), upem, width = shape(
        os.path.join(FONTS, font_file), axes, text=TEXT, tracking=tracking
    )
    paths = "".join(
        f'<path transform="translate({p["x"]:.2f} 0)" d="{p["d"]}"/>'
        for p in pieces
        if p["d"]
    )
    pad = 12
    vb_x = min_x - pad
    vb_y = -max_y - pad
    vb_w = (max_x - min_x) + 2 * pad
    vb_h = (max_y - min_y) + 2 * pad
    return (
        f'<svg viewBox="{vb_x:.1f} {vb_y:.1f} {vb_w:.1f} {vb_h:.1f}" '
        f'fill="currentColor" role="img" aria-label="BlackStudy">'
        f'<g transform="scale(1 -1)">{paths}</g></svg>'
    ), vb_w / vb_h


def main():
    cards = []
    for label, f, axes, tr in BASES:
        svg, ratio = svg_for(f, axes, tr)
        cards.append(
            f'<section><h2>{label}<span class="ratio">{ratio:.2f}</span></h2>'
            f'<div class="stage ink" style="--h:86px">{svg}</div>'
            f'<div class="rows">'
            f'<div class="stage ink sm" style="--h:26px">{svg}</div>'
            f'<div class="stage ink sm" style="--h:22px">{svg}</div>'
            f'<div class="stage paper sm" style="--h:22px">{svg}</div>'
            f'</div></section>'
        )

    html = f"""<!doctype html><html><head><meta charset="utf-8">
<title>BlackStudy base comparison</title>
<style>
:root{{color-scheme:dark}}
*{{box-sizing:border-box}}
body{{margin:0;background:#0b0d0c;color:#f1f0e8;font-family:ui-monospace,monospace;padding:32px 36px 72px}}
h1{{font-size:11px;letter-spacing:.13em;text-transform:uppercase;color:#96958f;font-weight:500;margin:0 0 24px}}
section{{border:1px solid #2a2b28;background:#111512;margin-bottom:16px;padding:18px 22px}}
h2{{font:500 10px/1.4 ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:#96958f;margin:0 0 12px;display:flex;justify-content:space-between}}
.ratio{{color:#5f625c}}
svg{{display:block;height:var(--h);width:auto;max-width:100%;color:#f1f0e8}}
.stage{{display:flex;align-items:center;min-height:calc(var(--h) + 20px);border:1px solid #241f1e;padding:10px 14px;background:#0b0d0c}}
.stage.paper{{background:#f1f0e8}}
.stage.paper svg{{color:#0b0d0c}}
.rows{{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}}
.rows .stage{{flex:1;min-width:140px}}
</style></head><body><h1>BlackStudy — base letterform comparison</h1>{''.join(cards)}</body></html>"""
    with open(os.path.join(HERE, "base-compare.html"), "w", encoding="utf-8") as fh:
        fh.write(html)
    print("wrote base-compare.html")


if __name__ == "__main__":
    main()
