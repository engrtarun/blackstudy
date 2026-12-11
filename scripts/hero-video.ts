/**
 * Download a YouTube video into `public/videos/hero/` for a custom hero slot.
 *
 *   bun run hero:video <youtube-url> <slug>
 *
 * Uses the machine's own yt-dlp + ffmpeg (merged 1080p mp4) and prints the
 * path to paste into /admin/feed. Deliberately a local script, not a server
 * route: the deployed Worker cannot write static assets, so the mp4 is
 * committed (or synced) with the build like any other file in public/.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const [, , url, slugRaw] = process.argv;

if (!url || !slugRaw) {
  console.error("usage: bun run hero:video <youtube-url> <slug>");
  console.error("example: bun run hero:video https://youtu.be/gWCoLK21iR4 cc-python-trailer");
  process.exit(1);
}

const slug = slugRaw
  .toLowerCase()
  .replace(/[^a-z0-9-]+/g, "-")
  .replace(/^-+|-+$/g, "")
  .slice(0, 60);
if (!slug) {
  console.error("slug must contain at least one letter or number");
  process.exit(1);
}

const dir = resolve(import.meta.dir, "..", "public", "videos", "hero");
mkdirSync(dir, { recursive: true });
const out = join(dir, `${slug}.mp4`);

const args = [
  "-f",
  "bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[height<=1080][ext=mp4]/b[height<=1080]",
  "--merge-output-format",
  "mp4",
  "--no-playlist",
  "--newline",
  "-o",
  out,
  url,
];

const result = spawnSync("yt-dlp", args, { stdio: "inherit" });

if (result.error) {
  console.error("yt-dlp is not installed or not on PATH. Install it, then retry.");
  process.exit(1);
}
if (result.status !== 0) process.exit(result.status ?? 1);
if (!existsSync(out)) {
  console.error(`download finished but ${out} is missing`);
  process.exit(1);
}

const megabytes = (statSync(out).size / 1_000_000).toFixed(1);
console.log(`\nSaved /videos/hero/${slug}.mp4 (${megabytes} MB)`);
console.log("Paste that path into the slot's Video URL field at /admin/feed.");
