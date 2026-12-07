#!/usr/bin/env python3
"""Shape candidate wordmarks from open-licensed fonts and emit preview SVGs.

This is a design-time tool only. The final wordmark is hard-coded in
src/components/wordmark.tsx, so nothing here ships.
"""
import io
import math
import os
import sys

import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.misc.transform import Transform

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, "fonts")
TEXT = "blackstudy"


def shape(font_path, axes, text=TEXT, tracking=0.0, features=None):
    """Return (paths, bbox, units_per_em, advance_width)."""
    font = TTFont(font_path)
    if axes:
        font = instantiateVariableFont(font, axes, inplace=False, updateFontNames=False)
    upem = font["head"].unitsPerEm
    glyph_set = font.getGlyphSet()
    cmap = font.getBestCmap()

    buf = io.BytesIO()
    font.save(buf)
    buf.seek(0)
    blob = hb.Blob(buf.read())
    face = hb.Face(blob)
    hb_font = hb.Font(face)
    hb_buf = hb.Buffer()
    hb_buf.add_str(text)
    hb_buf.guess_segment_properties()
    hb.shape(hb_font, hb_buf, features or {})

    # glyph order for TTFont: hb info gid -> glyph name
    order = font.getGlyphOrder()
    tracking_units = tracking * upem

    pieces = []
    x = 0.0
    cursor = 0.0
    min_x = min_y = math.inf
    max_x = max_y = -math.inf
    for i, (info, pos) in enumerate(zip(hb_buf.glyph_infos, hb_buf.glyph_positions)):
        name = order[info.codepoint]
        glyph = glyph_set[name]
        gx = cursor + pos.x_offset
        gy = pos.y_offset

        pen = SVGPathPen(glyph_set)
        glyph.draw(pen)
        d = pen.getCommands()

        bpen = BoundsPen(glyph_set)
        glyph.draw(bpen)
        if bpen.bounds:
            bx0, by0, bx1, by1 = bpen.bounds
            min_x = min(min_x, gx + bx0)
            max_x = max(max_x, gx + bx1)
            min_y = min(min_y, gy + by0)
            max_y = max(max_y, gy + by1)

        pieces.append(
            {
                "name": name,
                "x": gx,
                "y": gy,
                "d": d,
                "advance": pos.x_advance,
            }
        )
        cursor += pos.x_advance
        if i < len(hb_buf.glyph_infos) - 1:
            cursor += tracking_units

    width = cursor
    return pieces, (min_x, min_y, max_x, max_y), upem, width


def svg_from_shape(name, font_path, axes, tracking, fill, css_class="", fixed_width=None):
    pieces, (min_x, min_y, max_x, max_y), upem, width = shape(
        font_path, axes, tracking=tracking
    )
    pad = upem * 0.02
    vb_x = min_x - pad
    vb_y = -max_y - pad
    vb_w = (max_x - min_x) + pad * 2
    vb_h = (max_y - min_y) + pad * 2
    height_ratio = vb_h / vb_w

    paths = []
    # SVG y is down; glyphs are y-up, so invert around the baseline.
    for p in pieces:
        if not p["d"]:
            continue
        paths.append(
            f'<path transform="translate({p["x"]:.2f} 0) scale(1 -1)" d="{p["d"]}"/>'
        )

    style = f' style="--h:{height_ratio:.4f}"'
    if fixed_width:
        style = f' style="--h:{height_ratio:.4f};width:{fixed_width}px"'
    return (
        f'<svg class="mark {css_class}" viewBox="{vb_x:.2f} {vb_y:.2f} {vb_w:.2f} {vb_h:.2f}" '
        f'fill="{fill}" aria-label="blackstudy wordmark" role="img"{style}>'
        + "".join(paths)
        + "</svg>"
    )


CANDIDATES = [
    ("Fraunces Roman 800 / wonk", "fraunces-roman.ttf", {"wght": 800, "opsz": 144, "SOFT": 100, "WONK": 1}, -0.015),
    ("Fraunces Roman 700 / soft", "fraunces-roman.ttf", {"wght": 700, "opsz": 144, "SOFT": 100, "WONK": 1}, -0.02),
    ("Fraunces Italic 700", "fraunces-italic.ttf", {"wght": 700, "opsz": 144, "SOFT": 100, "WONK": 1}, -0.01),
    ("Newsreader Roman 800", "newsreader-roman.ttf", {"wght": 800, "opsz": 72}, -0.015),
    ("Newsreader Italic 800", "newsreader-italic.ttf", {"wght": 800, "opsz": 72}, -0.01),
    ("Instrument Serif", "instrument-serif.ttf", None, -0.005),
    ("Instrument Serif Italic", "instrument-serif-italic.ttf", None, -0.005),
    ("Bricolage 800 / 96 / wide", "bricolage.ttf", {"wght": 800, "opsz": 96, "wdth": 100}, -0.02),
    ("Bricolage 800 / 96 / narrow", "bricolage.ttf", {"wght": 800, "opsz": 96, "wdth": 88}, -0.01),
    ("Archivo 800 / 112", "archivo.ttf", {"wght": 800, "wdth": 112}, -0.03),
    ("Poppins 600", "poppins.ttf", None, -0.02),
]


def main():
    out = []
    out.append(
        """<!doctype html><html><head><meta charset="utf-8">
<title>Wordmark candidates</title>
<style>
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:#0b0d0c;color:#f1f0e8;font-family:ui-monospace,monospace;padding:40px 44px 80px}
h1{font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:#96958f;font-weight:500;margin:0 0 28px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:20px}
.cand{border:1px solid #2a2b28;padding:26px 28px 22px;background:#111512;display:flex;flex-direction:column;gap:20px}
.cand h2{font:500 11px/1.4 ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:#96958f;margin:0}
.mark{display:block;height:auto;width:calc(100% - 2px);max-width:100%}
.big .mark{margin-top:6px}
.smallRow{display:flex;align-items:center;gap:24px;border-top:1px solid #2a2b28;padding-top:18px}
.smallRow .cell{display:flex;align-items:center;justify-content:center;height:56px;padding:0 14px;border:1px solid #2a2b28;border-radius:2px;background:#0b0d0c}
.smallRow .mark{height:24px;width:auto}
.smallRow .mark.h18{height:18px}
.label{font-size:10px;color:#96958f;letter-spacing:.05em;white-space:nowrap}
</style></head><body><h1>blackstudy — shape candidates</h1><div class="grid">"""
    )

    for label, filename, axes, tracking in CANDIDATES:
        path = os.path.join(FONTS, filename)
        svg = svg_from_shape(label, path, axes, tracking, "#f1f0e8")
        small = svg.replace('class="mark "', 'class="mark small"')
        out.append(
            f'<section class="cand"><h2>{label}</h2><div class="big">{svg}</div>'
            f'<div class="smallRow"><div class="cell">{small}</div>'
            f'<div class="cell">{small.replace("height:auto", "height:18px")}</div>'
            f'<span class="label">24px / 18px</span></div></section>'
        )

    out.append("</div></body></html>")
    with open(os.path.join(HERE, "candidates.html"), "w", encoding="utf-8") as f:
        f.write("\n".join(out))
    print("wrote candidates.html")


if __name__ == "__main__":
    main()
