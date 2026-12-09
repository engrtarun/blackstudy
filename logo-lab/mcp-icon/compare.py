from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

base = Path("logo-lab/mcp-icon/renders")
variants = [("a-lime-tile", "A scale 7"), ("a2-lime-tile-large", "A2 scale 8")]
sizes = [64, 32, 24]
row_h = 150
canvas = Image.new("RGB", (900, row_h * len(variants) * 2 + 40), "#F7F7F5")
draw = ImageDraw.Draw(canvas)
font = ImageFont.load_default(size=15)
small = ImageFont.load_default(size=11)

y = 20
for bg, fg, label in [("#F7F7F5", "#333333", "light"), ("#111311", "#E8E8E3", "dark")]:
    draw.text((16, y), label, fill=fg, font=font)
    for name, vlabel in variants:
        y += 30
        draw.text((16, y + 6), vlabel, fill=fg, font=small)
        x = 120
        for size in sizes:
            img = Image.open(base / f"{name}-{size}.png").convert("RGBA")
            canvas.paste(img, (x, y), img)
            draw.text((x, y + size + 2), f"{size}px", fill=fg, font=small)
            x += size + 20
        # magnified 32px on the right
        img = Image.open(base / f"{name}-32.png").convert("RGBA").resize((128, 128), Image.NEAREST)
        canvas.paste(img, (500, y), img)
        draw.text((500, y + 130), "32px at 4x", fill=fg, font=small)
        y += row_h
draw.rectangle([0, 0, 899, 9], fill="#C8F169")
canvas.save("logo-lab/mcp-icon/compare.png")
print("ok")
