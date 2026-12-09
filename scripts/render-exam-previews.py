#!/usr/bin/env python3
"""Render page previews for every PDF in public/exams.

The MCP server returns real file bytes, not just a URL. PDFs are embedded as
application/pdf, and each page is also written as PNG/JPG so clients that
cannot render an embedded PDF still get a readable image.

By default only question papers and answer keys from src/data/exams.ts are
rendered: date sheets are large scans and do not need page previews. Pass
--all to render every PDF in public/exams.

Usage:
    python scripts/render-exam-previews.py
    python scripts/render-exam-previews.py --force --dpi 144 --quality 82
    python scripts/render-exam-previews.py --all

Output:
    public/exams/previews/<pdf-stem>/page-01.png
    public/exams/previews/<pdf-stem>/page-01.jpg
    public/exams/previews/manifest.json
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

try:
    import pymupdf
except ImportError:  # older PyMuPDF installs the deprecated fitz alias
    import fitz as pymupdf  # type: ignore[no-redef]

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
EXAMS = ROOT / "public" / "exams"
PREVIEWS = EXAMS / "previews"
EXAM_DATA = ROOT / "src" / "data" / "exams.ts"
PAPER_KINDS = ("question-paper", "answer-key")


def paper_pdfs() -> list[Path]:
    """Question papers and answer keys declared in the exam data file."""
    source = EXAM_DATA.read_text(encoding="utf-8")
    stems: list[str] = []
    for block in re.finditer(r"\{[^{}]*\}", source, re.S):
        chunk = block.group(0)
        if not any(f'kind: "{kind}"' in chunk for kind in PAPER_KINDS):
            continue
        href = re.search(r'href:\s*"(/exams/[^"]+\.pdf)"', chunk)
        if href and Path(href.group(1)).stem not in stems:
            stems.append(Path(href.group(1)).stem)
    return [EXAMS / f"{stem}.pdf" for stem in stems]


def render_page(page: "pymupdf.Page", dpi: int, quality: int, png: Path, jpg: Path) -> tuple[int, int]:
    scale = dpi / 72
    pix = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
    image = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    image.save(png, "PNG", optimize=True)
    image.save(jpg, "JPEG", quality=quality, optimize=True, progressive=True)
    return pix.width, pix.height


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="re-render existing previews")
    parser.add_argument("--all", action="store_true", help="render date sheets too")
    parser.add_argument("--dpi", type=int, default=144)
    parser.add_argument("--quality", type=int, default=82)
    args = parser.parse_args()

    PREVIEWS.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, dict[str, object]] = {}
    rendered = 0
    pdfs = sorted(EXAMS.glob("*.pdf")) if args.all else [pdf for pdf in paper_pdfs() if pdf.exists()]

    for pdf in pdfs:
        out_dir = PREVIEWS / pdf.stem
        out_dir.mkdir(parents=True, exist_ok=True)
        document = pymupdf.open(pdf)
        try:
            pages = []
            for index, page in enumerate(document, start=1):
                png = out_dir / f"page-{index:02d}.png"
                jpg = out_dir / f"page-{index:02d}.jpg"
                if args.force or not png.exists() or not jpg.exists():
                    width, height = render_page(page, args.dpi, args.quality, png, jpg)
                    rendered += 1
                else:
                    with Image.open(png) as image:
                        width, height = image.size
                pages.append({"page": index, "width": width, "height": height})
            manifest[pdf.stem] = {
                "pdf": f"/exams/{pdf.name}",
                "pages": pages,
                "dpi": args.dpi,
                "jpgQuality": args.quality,
            }
            print(f"{pdf.name}: {len(pages)} page(s)")
        finally:
            document.close()

    (PREVIEWS / "manifest.json").write_text(
        json.dumps(manifest, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )
    print(f"Rendered {rendered} page(s) into {PREVIEWS.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
