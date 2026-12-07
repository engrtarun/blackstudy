#!/usr/bin/env python3
"""Build the BlackStudy wordmark from Fraunces outlines.

Design notes
------------
* Base: Fraunces Roman, wght 800, opsz 144, WONK 1 — the wonky serifs and
  the calligraphic `y` are what make this feel drawn rather than typed.
* "B" and "S" stay capitals; the rest is lowercase.
* Spacing is optical, not the font's default: each gap is set by target ink
  distance so the seam between "Black" and "Study" reads as a compound.
* Signature: the `y` descender ends in a bulbous ink drop. That drop is
  painted Acid Lime, so the mark signs off with a single dot.
"""
import os
import sys

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
import io
import uharfbuzz as hb

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, "fonts")
TEXT = "BlackStudy"
LIME = "#c8f169"


def load_font(pin):
    f = TTFont(os.path.join(FONTS, "fraunces-roman.ttf"))
    return instantiateVariableFont(f, pin, inplace=False, updateFontNames=False)


def shape(font, text=TEXT, precision=None):
    upem = font["head"].unitsPerEm
    gs = font.getGlyphSet()
    cmap = font.getBestCmap()
    ntos = (lambda v: f"{v:.0f}") if precision == 0 else str

    buf = io.BytesIO()
    font.save(buf)
    face = hb.Face(hb.Blob(buf.getvalue()))
    hbfont = hb.Font(face)
    b = hb.Buffer()
    b.add_str(text)
    b.guess_segment_properties()
    hb.shape(hbfont, b, {})

    order = font.getGlyphOrder()
    items = []
    cursor = 0.0
    for info, pos in zip(b.glyph_infos, b.glyph_positions):
        name = order[info.codepoint]
        g = gs[name]
        bp = BoundsPen(gs)
        g.draw(bp)
        sp = SVGPathPen(gs, ntos=ntos)
        g.draw(sp)
        items.append(
            {
                "char": text[len(items)],
                "name": name,
                "x": cursor + pos.x_offset,
                "adv": pos.x_advance,
                "bounds": bp.bounds,
                "d": sp.getCommands(),
            }
        )
        cursor += pos.x_advance
    return items, upem


def place(items, gaps):
    """Set each origin so the ink gap between neighbours equals `gaps`."""
    cur_x = 0.0
    placed = []
    prev_right = None
    for i, it in enumerate(items):
        x0, y0, x1, y1 = it["bounds"]
        if i == 0:
            cur_x = -x0
        else:
            target = gaps.get((items[i - 1]["char"], it["char"]), gaps["_default"])
            cur_x = prev_right + target - x0
        placed.append({**it, "px": cur_x})
        prev_right = cur_x + x1
    return placed


def report(placed, items, upem):
    out = []
    for i, it in enumerate(placed):
        if i:
            prev = placed[i - 1]
            gap = (it["px"] + it["bounds"][0]) - (prev["px"] + prev["bounds"][2])
            out.append(f"{prev['char']}{it['char']}={gap/upem*1000:.0f}")
    return " ".join(out)


def blob(placed):
    """Centroid-ish centre + radius of the y ink drop (font units)."""
    y = placed[-1]
    x0, y0, x1, y1 = y["bounds"]
    # the drop is the lowest-left mass of the y
    cx = y["px"] + 205
    cy = -385
    return cx, cy, 138


def build(pin, gaps, accent="seal", radius=138, tail=1.0, lime=LIME):
    font = load_font(pin)
    items, upem = shape(font)
    placed = place(items, gaps)

    paths = []
    for it in placed:
        d = it["d"]
        if not d:
            continue
        paths.append(f'<path transform="translate({it["px"]:.2f} 0)" d="{d}"/>')

    body = "".join(paths)
    extra = ""

    if accent == "seal":
        cx, cy, r = blob(placed)
        extra = f'<circle cx="{cx:.0f}" cy="{cy}" r="{radius}" fill="{lime}"/>'
    elif accent == "clip":
        cx, cy, r = blob(placed)
        y = placed[-1]
        extra = (
            f'<clipPath id="ymask"><path transform="translate({y["px"]:.2f} 0)" d="{y["d"]}"/></clipPath>'
            f'<g clip-path="url(#ymask)"><circle cx="{cx:.0f}" cy="{cy}" r="260" fill="{lime}"/></g>'
        )
    elif accent == "period":
        last = placed[-1]
        px = last["px"] + last["bounds"][2] + 130
        extra = f'<circle cx="{px:.0f}" cy="-120" r="{radius}" fill="{lime}"/>'

    ys = [it["bounds"][1] for it in placed] + [it["bounds"][3] for it in placed]
    min_y, max_y = min(ys), max(ys)
    min_x = min(it["px"] + it["bounds"][0] for it in placed)
    max_x = max(it["px"] + it["bounds"][2] for it in placed)

    pad = 24
    vb_x, vb_y = min_x - pad, -max_y - pad
    vb_w, vb_h = (max_x - min_x) + 2 * pad, (max_y - min_y) + 2 * pad

    svg = (
        f'<svg viewBox="{vb_x:.0f} {vb_y:.0f} {vb_w:.0f} {vb_h:.0f}" fill="currentColor" '
        f'role="img" aria-label="BlackStudy">'
        f'<g transform="scale(1 -1)">{body}{extra}</g></svg>'
    )
    return svg, vb_w / vb_h, report(placed, items, upem)


PIN = {"wght": 800, "opsz": 144, "SOFT": 0, "WONK": 1}

GAPS_TIGHT = {"_default": 26, ("k", "S"): 110, ("B", "l"): 18, ("y", "y"): 26}
GAPS_OPTICAL = {"_default": 60, ("k", "S"): 120, ("B", "l"): 40, ("c", "k"): 70, ("S", "t"): 55, ("t", "u"): 45, ("u", "d"): 55}
GAPS_WIDE = {"_default": 96, ("k", "S"): 150, ("B", "l"): 60}

VARIANTS = [
    ("A · optical gaps + lime drop", PIN, GAPS_OPTICAL, "seal", 138),
    ("B · optical gaps, no accent", PIN, GAPS_OPTICAL, "none", 138),
    ("C · tight gaps + lime drop", PIN, GAPS_TIGHT, "seal", 138),
    ("D · clip the drop (true ink)", PIN, GAPS_OPTICAL, "clip", 138),
    ("E · lime period after y", PIN, GAPS_OPTICAL, "period", 120),
    ("F · optical, lime drop 160", PIN, GAPS_OPTICAL, "seal", 160),
]


def main():
    cards = []
    for label, pin, gaps, accent, radius in VARIANTS:
        svg, ratio, gaps_report = build(pin, gaps, accent=accent, radius=radius)
        cards.append(
            f'<section><h2>{label}<span>{gaps_report}</span></h2>'
            f'<div class="stage ink" style="--h:92px">{svg}</div>'
            f'<div class="rows">'
            f'<div class="stage ink sm" style="--h:26px">{svg}</div>'
            f'<div class="stage ink sm" style="--h:22px">{svg}</div>'
            f'<div class="stage paper sm" style="--h:22px">{svg}</div>'
            f"</div></section>"
        )

    html = f"""<!doctype html><html><head><meta charset="utf-8">
<title>BlackStudy wordmark</title>
<style>
:root{{color-scheme:dark}}
*{{box-sizing:border-box}}
body{{margin:0;background:#0b0d0c;color:#f1f0e8;font-family:ui-monospace,monospace;padding:32px 36px 72px}}
h1{{font-size:11px;letter-spacing:.13em;text-transform:uppercase;color:#96958f;font-weight:500;margin:0 0 22px}}
section{{border:1px solid #2a2b28;background:#111512;margin-bottom:16px;padding:18px 22px}}
h2{{font:500 10px/1.4 ui-monospace,monospace;letter-spacing:.06em;text-transform:uppercase;color:#96958f;margin:0 0 12px;display:flex;gap:18px;justify-content:space-between}}
h2 span{{color:#585b55;letter-spacing:0;text-transform:none}}
svg{{display:block;height:var(--h);width:auto;max-width:100%;color:#f1f0e8}}
.stage{{display:flex;align-items:center;min-height:calc(var(--h) + 22px);border:1px solid #241f1e;padding:10px 14px;background:#0b0d0c}}
.stage.paper{{background:#f1f0e8}}
.stage.paper svg{{color:#0b0d0c}}
.rows{{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}}
.rows .stage{{flex:1;min-width:150px}}
</style></head><body><h1>BlackStudy — wordmark build</h1>{''.join(cards)}</body></html>"""
    with open(os.path.join(HERE, "mark.html"), "w", encoding="utf-8") as fh:
        fh.write(html)
    print("wrote mark.html")


if __name__ == "__main__":
    main()
