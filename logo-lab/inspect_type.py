import io
import json
import os
import sys

import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.boundsPen import BoundsPen

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, "fonts")


def inspect(font_path, axes, text="blackstudy", tracking=0.0):
    font = TTFont(font_path)
    if axes:
        font = instantiateVariableFont(font, axes, inplace=False, updateFontNames=False)
    upem = font["head"].unitsPerEm
    gs = font.getGlyphSet()
    buf = io.BytesIO()
    font.save(buf)
    blob = hb.Blob(buf.getvalue())
    face = hb.Face(blob)
    hb_font = hb.Font(face)
    b = hb.Buffer()
    b.add_str(text)
    b.guess_segment_properties()
    hb.shape(hb_font, b, {})

    order = font.getGlyphOrder()
    cursor = 0.0
    rows = []
    for i, (info, pos) in enumerate(zip(b.glyph_infos, b.glyph_positions)):
        name = order[info.codepoint]
        glyph = gs[name]
        pen = BoundsPen(gs)
        glyph.draw(pen)
        bounds = pen.bounds
        rows.append(
            {
                "char": text[i],
                "glyph": name,
                "x": round(cursor + pos.x_offset, 1),
                "advance": pos.x_advance,
                "bounds": [round(v, 1) for v in bounds] if bounds else None,
            }
        )
        cursor += pos.x_advance
        if i < len(text) - 1:
            cursor += tracking * upem
    print(json.dumps({"upem": upem, "axes": axes, "tracking": tracking, "total": round(cursor, 1), "glyphs": rows}, indent=1))


if __name__ == "__main__":
    print("== Bricolage 800 wide ==")
    inspect(os.path.join(FONTS, "bricolage.ttf"), {"wght": 800, "opsz": 96, "wdth": 100}, tracking=-0.02)
    print("== Bricolage 800 narrow ==")
    inspect(os.path.join(FONTS, "bricolage.ttf"), {"wght": 800, "opsz": 96, "wdth": 88}, tracking=-0.01)
