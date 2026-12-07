#!/usr/bin/env python3
"""Compare monoline/rounded bases for the new BlackStudy wordmark."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from build_mark import shape, place

FONTS = os.path.join(HERE, "fonts")
TEXT = "BlackStudy"

BASES = [
    ("Quicksand 500", "quicksand.ttf", {"wght": 500}, {"_default": 46}),
    ("Quicksand 600", "quicksand.ttf", {"wght": 600}, {"_default": 42}),
    ("Comfortaa 500", "comfortaa.ttf", {"wght": 500}, {"_default": 44}),
    ("Comfortaa 600", "comfortaa.ttf", {"wght": 600}, {"_default": 40}),
    ("Fredoka 500", "fredoka.ttf", {"wght": 500, "wdth": 100}, {"_default": 46}),
    ("Baloo 2 500", "baloo2.ttf", {"wght": 500}, {"_default": 42}),
    ("Poppins 400", "poppins.ttf", None, {"_default": 48}),
]


def render(filename, pin, gaps):
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont

    f = TTFont(os.path.join(FONTS, filename))
    if pin:
        f = instantiateVariableFont(f, pin, inplace=False, updateFontNames=False)
    items, upem = shape(f, text=TEXT, precision=0)
    placed = place(items, gaps)

    paths = "".join(
        f'<path transform="translate({it["px"]:.0f} 0)" d="{it["d"]}"/>'
        for it in placed
        if it["d"]
    )
    min_x = min(it["px"] + it["bounds"][0] for it in placed)
    max_x = max(it["px"] + it["bounds"][2] for it in placed)
    min_y = min(it["bounds"][1] for it in placed)
    max_y = max(it["bounds"][3] for it in placed)
    pad = 16
    vb = (
        f"{min_x-pad:.0f} {-max_y-pad:.0f} "
        f"{(max_x-min_x)+2*pad:.0f} {(max_y-min_y)+2*pad:.0f}"
    )
    return (
        f'<svg viewBox="{vb}" fill="currentColor"><g transform="scale(1 -1)">{paths}</g></svg>',
        (max_x - min_x) / (max_y - min_y),
    )


def main():
    cards = []
    for label, fn, pin, gaps in BASES:
        if not os.path.exists(os.path.join(FONTS, fn)):
            cards.append(f'<section><h2>{label} — missing {fn}</h2></section>')
            continue
        svg, ratio = render(fn, pin, gaps)
        cards.append(
            f'<section><h2>{label}<span>ratio {ratio:.2f}</span></h2>'
            f'<div class="stage ink" style="--h:96px">{svg}</div>'
            f'<div class="rows">'
            f'<div class="stage ink sm" style="--h:27px">{svg}</div>'
            f'<div class="stage ink sm" style="--h:22px">{svg}</div>'
            f'<div class="stage paper sm" style="--h:27px">{svg}</div>'
            f"</div></section>"
        )

    html = f"""<!doctype html><html><head><meta charset="utf-8">
<title>monoline bases</title>
<style>
:root{{color-scheme:dark}}
*{{box-sizing:border-box}}
body{{margin:0;background:#0b0d0c;color:#f1f0e8;font-family:ui-monospace,monospace;padding:30px 34px 70px}}
h1{{font-size:11px;letter-spacing:.13em;text-transform:uppercase;color:#96958f;font-weight:500;margin:0 0 22px}}
section{{border:1px solid #2a2b28;background:#111512;margin-bottom:14px;padding:18px 22px}}
h2{{font:500 10px/1.4 ui-monospace,monospace;letter-spacing:.09em;text-transform:uppercase;color:#96958f;margin:0 0 12px;display:flex;justify-content:space-between}}
h2 span{{color:#585b55;text-transform:none}}
svg{{display:block;height:var(--h);width:auto;max-width:100%;color:#f1f0e8}}
.stage{{display:flex;align-items:center;min-height:calc(var(--h) + 22px);border:1px solid #241f1e;padding:10px 14px;background:#0b0d0c}}
.stage.paper{{background:#f1f0e8}}
.stage.paper svg{{color:#0b0d0c}}
.rows{{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}}
.rows .stage{{flex:1;min-width:150px}}
</style></head><body><h1>BlackStudy — monoline bases</h1>{''.join(cards)}</body></html>"""
    with open(os.path.join(HERE, "round-bases.html"), "w", encoding="utf-8") as fh:
        fh.write(html)
    print("wrote round-bases.html")


if __name__ == "__main__":
    main()
