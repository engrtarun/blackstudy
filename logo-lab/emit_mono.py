#!/usr/bin/env python3
"""Emit the shipped monoline Wordmark component + preview page."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

from build_yarc import build, compose, GAPS

# Elliptical descender loop: 150 x 120, opening just left of twelve o'clock so
# the terminal points up-and-right instead of dead level.
CFG = {"rx": 150, "ry": 120, "cy": -150, "stop": -255}

PAD = 18


def component(out):
    vb = " ".join(str(v) for v in out["vb"])
    return (
        "/*\n"
        " * BlackStudy wordmark.\n"
        " *\n"
        " * Monoline letterforms from Quicksand (OFL, wght 560), spaced optically\n"
        " * and frozen as paths \u2014 no webfont request and no layout shift. The y's\n"
        " * descender is redrawn as an elliptical loop: the mark's one custom\n"
        " * gesture, and the reason it is not just set type.\n"
        " *\n"
        " * Monochrome on purpose. Lime belongs to interactive things in this UI,\n"
        " * so the wordmark only takes it on hover.\n"
        " *\n"
        " * Regenerate rather than hand-edit the path data.\n"
        " */\n"
        "export function Wordmark({\n"
        "  className,\n"
        "  decorative = false,\n"
        "}: {\n"
        "  className?: string;\n"
        "  /** Set when the surrounding link already has an accessible name. */\n"
        "  decorative?: boolean;\n"
        "}) {\n"
        "  return (\n"
        "    <svg\n"
        f'      viewBox="{vb}"\n'
        '      role={decorative ? undefined : "img"}\n'
        '      aria-label={decorative ? undefined : "BlackStudy"}\n'
        "      aria-hidden={decorative || undefined}\n"
        '      focusable="false"\n'
        '      fill="currentColor"\n'
        "      className={className}\n"
        "    >\n"
        '      <g transform="scale(1 -1)">\n'
        f'        {out["paths"]}\n'
        f'        {out["tail"]}\n'
        "      </g>\n"
        "    </svg>\n"
        "  );\n"
        "}\n"
    )


PREVIEW = """<!doctype html><html><head><meta charset="utf-8"><title>wordmark</title>
<style>
  :root{--ink:#0b0d0c;--paper:#f1f0e8;--lime:#c8f169;--line:#2a2b28;--muted:#96958f}
  *{box-sizing:border-box}
  body{margin:0;background:var(--ink);color:var(--paper);font-family:ui-monospace,monospace;padding:26px 30px 60px}
  h1{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin:0 0 8px;font-weight:500}
  .note{font-size:10px;color:#585b55;margin:0 0 20px}
  .bar{display:flex;align-items:center;height:56px;padding:0 16px;border:1px solid var(--line);background:rgba(11,13,12,.85);gap:12px;margin-bottom:10px}
  .brand{display:inline-flex;align-items:center;color:var(--paper);text-decoration:none;transition:color .16s ease}
  .brand:hover{color:var(--lime)}
  .wm{height:30px;width:auto;display:block}
  .wm-sm{height:26px;width:auto;display:block}
  .sep{color:var(--line)}
  .crumb{font-size:12px;color:var(--muted)}
  .right{margin-left:auto;display:flex;gap:8px;align-items:center}
  .pill{font:500 11px/1 ui-monospace,monospace;border:1px solid var(--line);padding:8px 10px;color:var(--muted)}
  .stack{border:1px solid var(--line);padding:16px 18px;display:flex;align-items:center;gap:20px;margin-bottom:10px;background:#111512}
  .paper{background:var(--paper);color:var(--ink)}
  .paper svg{color:var(--ink)}
  .label{font-size:10px;color:var(--muted)}
  .phone{width:390px;border:1px solid var(--line)}
  .draw{display:flex;flex-direction:column;gap:14px;border:1px solid var(--line);padding:18px 20px;margin-bottom:10px;background:#111512}
  .draw div{display:flex;align-items:center;gap:14px}
</style></head><body>
<h1>BlackStudy wordmark</h1>
<p class="note">30px tall in the header &middot; 20px caps &middot; hover goes lime</p>

<div class="bar">
  <a class="brand" href="#"><svg class="wm" viewBox="__VB__" role="img" aria-label="BlackStudy" fill="currentColor"><g transform="scale(1 -1)">__PATHS____TAIL__</g></svg></a>
  <span class="sep">/</span><span class="crumb">library</span>
  <span class="right"><span class="pill">&#8984;K</span><span class="pill">AI</span></span>
</div>
<div class="bar">
  <a class="brand" href="#"><svg class="wm-sm" viewBox="__VB__" role="img" aria-label="BlackStudy" fill="currentColor"><g transform="scale(1 -1)">__PATHS____TAIL__</g></svg></a>
  <span class="sep">/</span><span class="crumb">articles</span>
  <span class="right"><span class="pill">AI</span></span>
</div>
<div class="stack paper"><span class="label">paper</span>
  <svg style="height:30px;width:auto;display:block" viewBox="__VB__" fill="currentColor"><g transform="scale(1 -1)">__PATHS____TAIL__</g></svg>
</div>
<div class="draw"><span class="label">scale check</span>
  <div><svg style="height:104px;width:auto" viewBox="__VB__" fill="currentColor"><g transform="scale(1 -1)">__PATHS____TAIL__</g></svg></div>
  <div><svg style="height:56px;width:auto" viewBox="__VB__" fill="currentColor"><g transform="scale(1 -1)">__PATHS____TAIL__</g></svg></div>
  <div><svg style="height:30px;width:auto" viewBox="__VB__" fill="currentColor"><g transform="scale(1 -1)">__PATHS____TAIL__</g></svg></div>
  <div><svg style="height:22px;width:auto" viewBox="__VB__" fill="currentColor"><g transform="scale(1 -1)">__PATHS____TAIL__</g></svg></div>
</div>
<div class="phone"><div class="bar" style="border:0;border-bottom:1px solid var(--line);padding:0 12px">
  <a class="brand" href="#"><svg class="wm-sm" viewBox="__VB__" role="img" aria-label="BlackStudy" fill="currentColor"><g transform="scale(1 -1)">__PATHS____TAIL__</g></svg></a>
  <span class="right"><span class="pill">AI</span><span class="pill">&#9776;</span></span>
</div></div>
</body></html>"""


def main():
    out = build(CFG, GAPS)
    path = os.path.join(ROOT, "src", "components", "wordmark.tsx")
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(component(out))
    print("wrote", path)

    vb = out["vb"]
    print("viewBox", vb, "aspect", round(out["aspect"], 3))
    print("cap share", round(out["cap"], 3), "descender", round(out["descender"]))
    for h in (30, 27, 26, 22):
        print(f"  h={h} -> {h * vb[2] / vb[3]:.1f}px wide, caps {h * out['cap']:.1f}px")

    html = (
        PREVIEW.replace("__VB__", " ".join(str(v) for v in vb))
        .replace("__PATHS__", out["paths"])
        .replace("__TAIL__", out["tail"])
    )
    with open(os.path.join(HERE, "mono-preview.html"), "w", encoding="utf-8") as f:
        f.write(html)
    print("wrote mono-preview.html")


if __name__ == "__main__":
    main()
