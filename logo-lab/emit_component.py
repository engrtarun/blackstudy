#!/usr/bin/env python3
"""Emit the shipped Wordmark component plus a matching preview page.

The path data is generated once from Fraunces (OFL, wght 800 / opsz 144 /
WONK 1), spaced by hand, and then frozen into TSX. Nothing here ships at
runtime; the component is plain SVG.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

from build_mark import load_font, shape, place, PIN

TEXT = "BlackStudy"
LIME = "#C8F169"
CAP = 1400  # cap height in font units, used for sizing notes

# Ink gaps in font units (upem 2000). Straight-sided pairs sit tighter than
# round ones; the k-S seam gets the widest gap so the compound still reads.
GAPS = {
    "_default": 30,
    ("B", "l"): 24,
    ("l", "a"): 34,
    ("a", "c"): 30,
    ("c", "k"): 38,
    ("k", "S"): 74,
    ("S", "t"): 40,
    ("t", "u"): 34,
    ("u", "d"): 34,
    ("d", "y"): 34,
}

PAD = 24


def fmt(v):
    return f"{v:.0f}"


def build():
    font = load_font(PIN)
    items, upem = shape(font, precision=0)
    placed = place(items, GAPS)

    min_x = min(it["px"] + it["bounds"][0] for it in placed)
    max_x = max(it["px"] + it["bounds"][2] for it in placed)
    min_y = min(it["bounds"][1] for it in placed)
    max_y = max(it["bounds"][3] for it in placed)

    vb_x = round(min_x - PAD)
    vb_y = round(-max_y - PAD)
    vb_w = round((max_x - min_x) + 2 * PAD)
    vb_h = round((max_y - min_y) + 2 * PAD)

    paths = []
    for it in placed:
        d = it["d"]
        if not d:
            continue
        paths.append(
            f'        <path transform="translate({fmt(it["px"])} 0)" d="{d}" />'
        )

    y = placed[-1]
    drop_x = round(y["px"] + 205)
    drop_y = -385
    drop_r = 140

    return {
        "vb_x": vb_x,
        "vb_y": vb_y,
        "vb_w": vb_w,
        "vb_h": vb_h,
        "paths": paths,
        "drop_x": drop_x,
        "drop_y": drop_y,
        "drop_r": drop_r,
        "cap_ratio": CAP / vb_h,
        "aspect": vb_w / vb_h,
    }


def component(info):
    paths = "\n".join(info["paths"])
    return f'''/*
 * BlackStudy wordmark.
 *
 * Outlines are Fraunces (OFL) at wght 800 / opsz 144 / WONK 1, spaced by
 * hand and frozen here as paths — no webfont request, no layout shift.
 * The signature is the y's ink drop, painted Acid Lime. On hover the
 * letters take lime and the drop flips to paper, so the dot never
 * disappears into the word.
 *
 * Regenerate rather than hand-edit the path data.
 */
export function Wordmark({{ className }}: {{ className?: string }}) {{
  return (
    <svg
      viewBox="{info['vb_x']} {info['vb_y']} {info['vb_w']} {info['vb_h']}"
      role="img"
      aria-label="BlackStudy"
      focusable="false"
      fill="currentColor"
      className={{className}}
    >
      <g transform="scale(1 -1)">
{paths}
        <circle
          className="wordmark-drop"
          cx="{info['drop_x']}"
          cy="{info['drop_y']}"
          r="{info['drop_r']}"
          fill="var(--wordmark-accent, {LIME})"
        />
      </g>
    </svg>
  );
}}
'''


PREVIEW = """<!doctype html><html><head><meta charset="utf-8">
<title>wordmark preview</title>
<style>
  :root{{--ink:#0b0d0c;--paper:#f1f0e8;--lime:#c8f169;--line:#2a2b28;--muted:#96958f}}
  *{{box-sizing:border-box}}
  body{{margin:0;background:var(--ink);color:var(--paper);font-family:ui-monospace,monospace;padding:28px 30px 60px}}
  h1{{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin:0 0 18px;font-weight:500}}
  .note{{font-size:10px;color:#585b55;margin:0 0 22px;line-height:1.6}}
  .bar{{display:flex;align-items:center;height:56px;padding:0 16px;border:1px solid var(--line);background:rgba(11,13,12,.85);gap:12px;margin-bottom:10px}}
  .brand{{display:inline-flex;align-items:center;color:var(--paper);text-decoration:none;transition:color .16s ease}}
  .brand:hover{{color:var(--lime)}}
  .brand:hover .wordmark-drop{{fill:var(--paper)}}
  .wm{{height:27px;width:auto;display:block}}
  .wm-sm{{height:22px;width:auto;display:block}}
  .sep{{color:var(--line)}}
  .crumb{{font-family:ui-monospace,monospace;font-size:12px;color:var(--muted)}}
  .right{{margin-left:auto;display:flex;gap:8px;align-items:center}}
  .pill{{font:500 11px/1 ui-monospace,monospace;border:1px solid var(--line);padding:8px 10px;color:var(--muted)}}
  .stack{{border:1px solid var(--line);padding:16px 18px;display:flex;align-items:center;gap:20px;margin-bottom:10px;background:#111512}}
  .paper{{background:var(--paper);color:var(--ink)}}
  .paper .wm,.paper .wm-sm{{color:var(--ink)}}
  .label{{font-size:10px;color:var(--muted);letter-spacing:.04em}}
  .phone{{width:390px;border:1px solid var(--line);margin-top:6px}}
</style></head><body>
<h1>BlackStudy wordmark — in place</h1>
<p class="note">wm = 27px tall (18.5px caps) · wm-sm = 22px tall (15px caps)</p>
<div class="bar">
  <a class="brand" href="#"><svg class="wm" viewBox="{vb}" role="img" aria-label="BlackStudy" fill="currentColor"><g transform="scale(1 -1)">{paths}<circle class="wordmark-drop" cx="{dx}" cy="{dy}" r="{dr}" fill="var(--wordmark-accent,#c8f169)"/></g></svg></a>
  <span class="sep">/</span><span class="crumb">library</span>
  <span class="right"><span class="pill">⌘K</span><span class="pill">AI</span></span>
</div>
<div class="bar">
  <a class="brand" href="#"><svg class="wm-sm" viewBox="{vb}" role="img" aria-label="BlackStudy" fill="currentColor"><g transform="scale(1 -1)">{paths}<circle class="wordmark-drop" cx="{dx}" cy="{dy}" r="{dr}" fill="var(--wordmark-accent,#c8f169)"/></g></svg></a>
  <span class="sep">/</span><span class="crumb">library</span>
  <span class="right"><span class="pill">⌘K</span></span>
</div>
<div class="stack"><span class="label">big</span><svg style="height:72px;width:auto;display:block" viewBox="{vb}" fill="currentColor"><g transform="scale(1 -1)">{paths}<circle cx="{dx}" cy="{dy}" r="{dr}" fill="#c8f169"/></g></svg></div>
<div class="stack paper"><span class="label" style="color:#7a7b74">paper</span><svg style="height:27px;width:auto;display:block" viewBox="{vb}" fill="currentColor"><g transform="scale(1 -1)">{paths}<circle cx="{dx}" cy="{dy}" r="{dr}" fill="#8aa83f"/></g></svg></div>
<div class="phone"><div class="bar" style="border:0;border-bottom:1px solid var(--line);padding:0 12px">
  <a class="brand" href="#"><svg class="wm-sm" viewBox="{vb}" role="img" aria-label="BlackStudy" fill="currentColor"><g transform="scale(1 -1)">{paths}<circle class="wordmark-drop" cx="{dx}" cy="{dy}" r="{dr}" fill="var(--wordmark-accent,#c8f169)"/></g></svg></a>
  <span class="right"><span class="pill">AI</span><span class="pill">☰</span></span>
</div></div>
</body></html>"""


def main():
    info = build()
    out = os.path.join(ROOT, "src", "components", "wordmark.tsx")
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write(component(info))
    print(f"wrote {out}")

    print("viewBox", info["vb_x"], info["vb_y"], info["vb_w"], info["vb_h"])
    print("aspect", round(info["aspect"], 3), "cap ratio", round(info["cap_ratio"], 3))
    print("width at h=27 ->", round(27 * info["aspect"], 1), "px")
    print("width at h=22 ->", round(22 * info["aspect"], 1), "px")

    html = PREVIEW.format(
        vb=f"{info['vb_x']} {info['vb_y']} {info['vb_w']} {info['vb_h']}",
        paths="".join(info["paths"]).replace('        ', ''),
        dx=info["drop_x"],
        dy=info["drop_y"],
        dr=info["drop_r"],
    )
    prev = os.path.join(HERE, "preview.html")
    with open(prev, "w", encoding="utf-8") as f:
        f.write(html)
    print("wrote", prev)


if __name__ == "__main__":
    main()
