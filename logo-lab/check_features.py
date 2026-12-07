import io
import os

import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fonts")
f = TTFont(os.path.join(FONTS, "fraunces-roman.ttf"))
f = instantiateVariableFont(f, {"wght": 800, "opsz": 144, "SOFT": 0, "WONK": 1}, inplace=False)

# list GSUB ligature-ish substitutions
gsub = f["GSUB"].table
if gsub.FeatureList:
    for rec in gsub.FeatureList.FeatureRecord:
        print(rec.FeatureTag, "lookups:", rec.Feature.LookupListIndex)
print()

for tag in ("ss01", "liga"):
    for rec in gsub.FeatureList.FeatureRecord:
        if rec.FeatureTag != tag:
            continue
        for li in rec.Feature.LookupListIndex:
            lk = gsub.LookupList.Lookup[li]
            for st in lk.SubTable:
                if hasattr(st, "ligatures"):
                    for first, ligs in st.ligatures.items():
                        for lig in ligs:
                            print(tag, "ligature:", first, "+", lig.Component, "->", lig.LigGlyph)
                if hasattr(st, "mapping"):
                    print(tag, "single:", st.mapping)

buf = io.BytesIO()
f.save(buf)
face = hb.Face(hb.Blob(buf.getvalue()))
hbfont = hb.Font(face)
order = f.getGlyphOrder()
for feats in ({}, {"ss01": 1}, {"liga": 1}, {"ss01": 1, "liga": 1}):
    b = hb.Buffer()
    b.add_str("BlackStudy")
    b.guess_segment_properties()
    hb.shape(hbfont, b, feats)
    print(feats, "->", [order[i.codepoint] for i in b.glyph_infos])
