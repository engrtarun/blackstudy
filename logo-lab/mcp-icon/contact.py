from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

base = Path("logo-lab/mcp-icon/renders")
out = Path("logo-lab/mcp-icon/contact-sheet.png")
variants = [
    ("a-lime-tile", "A lime tile"),
    ("b-dark-ring", "B dark ring"),
    ("c-mono-book", "C mono book"),
]
sizes = [128, 64, 32, 24]
panel_w, panel_h = 430, 360
canvas = Image.new("RGB", (panel_w * 2, panel_h), "#F7F7F5")
draw = ImageDraw.Draw(canvas)
font = ImageFont.load_default(size=16)
small = ImageFont.load_default(size=12)

for panel, bg, fg in [(0, "#F7F7F5", "#333333"), (1, "#111311", "#E8E8E3")]:
    x0 = panel * panel_w
    draw.rectangle([x0, 0, x0 + panel_w, panel_h], fill=bg)
    draw.text((x0 + 20, 16), "Light surface" if panel == 0 else "Dark surface", fill=fg, font=font)
    for row, (name, label) in enumerate(variants):
        y = 54 + row * 100
        draw.text((x0 + 20, y), label, fill=fg, font=small)
        x = x0 + 130
        for size in sizes:
            img = Image.open(base / f"{name}-{size}.png").convert("RGBA")
            canvas.paste(img, (x, y - 4), img)
            x += size + 24
canvas.save(out)
print(out)
