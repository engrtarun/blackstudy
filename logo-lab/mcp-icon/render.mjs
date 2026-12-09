import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const dir = "logo-lab/mcp-icon";
const variants = ["a2-lime-tile-large", "a-lime-tile", "b-dark-ring", "c-mono-book"];
const sizes = [512, 256, 128, 64, 32, 24];
await mkdir(path.join(dir, "renders"), { recursive: true });

for (const name of variants) {
  const src = path.join(dir, `${name}.svg`);
  for (const size of sizes) {
    await sharp(src, { density: 384 })
      .resize(size, size)
      .png({ palette: name === "a2-lime-tile-large", quality: 100, effort: 10 })
      .toFile(path.join(dir, "renders", `${name}-${size}.png`));
  }
}
console.log("rendered");
