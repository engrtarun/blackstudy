import os

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.boundsPen import BoundsPen

FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fonts")

f = TTFont(os.path.join(FONTS, "quicksand.ttf"))
f = instantiateVariableFont(f, {"wght": 560}, inplace=False, updateFontNames=False)
gs = f.getGlyphSet()
cmap = f.getBestCmap()

print("upem", f["head"].unitsPerEm)
os2 = f["OS/2"]
hhea = f["hhea"]
print("capHeight", getattr(os2, "sCapHeight", None), "xHeight", getattr(os2, "sxHeight", None))
print("ascender", hhea.ascent, "descender", hhea.descent)


def info(ch):
    name = cmap[ord(ch)]
    g = gs[name]
    bp = BoundsPen(gs)
    g.draw(bp)
    print(f"{ch}: name={name} adv={f['hmtx'][name][0]} bounds={bp.bounds}")
    return name, bp.bounds


for ch in "BlackStudy":
    info(ch)

print()
for ch in "y":
    name = cmap[ord(ch)]
    pen = RecordingPen()
    gs[name].draw(pen)
    print(f"=== {ch} ===")
    for op, args in pen.value:
        if op == "closePath":
            print("  close")
            continue
        pts = " ".join(f"({p[0]:.1f},{p[1]:.1f})" for p in args)
        print(f"  {op:9} {pts}")

# stem width probe: horizontal slice through the l at mid x-height
def stem_width(ch, y):
    name = cmap[ord(ch)]
    g = gs[name]
    from fontTools.pens.recordingPen import RecordingPen
    from fontTools.pens.basePen import BasePen
    hits = []

    class Probe(BasePen):
        def __init__(self, glyphSet):
            super().__init__(glyphSet)
            self.last = None
            self.start = None

        def _moveTo(self, p):
            self.last = p
            self.start = p

        def _lineTo(self, p):
            self._seg(self.last, p)
            self.last = p

        def _curveToOne(self, p1, p2, p3):
            # flatten cubic
            p0 = self.last
            steps = 24
            prev = p0
            for i in range(1, steps + 1):
                t = i / steps
                mt = 1 - t
                x = mt**3*p0[0] + 3*mt*mt*t*p1[0] + 3*mt*t*t*p2[0] + t**3*p3[0]
                yy = mt**3*p0[1] + 3*mt*mt*t*p1[1] + 3*mt*t*t*p2[1] + t**3*p3[1]
                self._seg(prev, (x, yy))
                prev = (x, yy)
            self.last = p3

        def _qCurveToOne(self, p1, p2):
            p0 = self.last
            steps = 24
            prev = p0
            for i in range(1, steps + 1):
                t = i / steps
                mt = 1 - t
                x = mt*mt*p0[0] + 2*mt*t*p1[0] + t*t*p2[0]
                yy = mt*mt*p0[1] + 2*mt*t*p1[1] + t*t*p2[1]
                self._seg(prev, (x, yy))
                prev = (x, yy)
            self.last = p2

        def _seg(self, a, b):
            if (a[1] - y) * (b[1] - y) <= 0 and a[1] != b[1]:
                t = (y - a[1]) / (b[1] - a[1])
                hits.append(a[0] + t * (b[0] - a[0]))

        def _closePath(self):
            self._seg(self.last, self.start)

    g.draw(Probe(gs))
    hits.sort()
    return [round(h, 1) for h in hits]

print()
for ch in "ld":
    for y in (300, 500, 700):
        print(f"stem probe {ch} at y={y}: {stem_width(ch, y)}")
