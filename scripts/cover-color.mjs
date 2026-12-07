// Dominant cover colour for the generation script.
//
// The browser uses a canvas; Node/Bun cannot. Wikimedia thumbnails can be asked
// for a 250px copy, which is small enough to decode with two pure-JS decoders
// and cheap enough that a failed fetch never blocks the article. The shared
// quantiser lives in src/lib/article-color.ts, so the script and the editor
// agree on which colour "dominant" means.

import jpeg from "jpeg-js";
import { PNG } from "pngjs";
import { dominantColorFromPixels } from "../src/lib/article-color.ts";

const UA = "BlackStudyBot/1.0 (editorial image check; contact: editorial@blackstudy.in)";

/** Wikimedia only serves a whitelist of thumb widths; 250px is on it. */
function smallThumb(url) {
  try {
    const parsed = new URL(url);
    if (!/^(upload|thumb)\.wikimedia\.org$/.test(parsed.hostname)) return url;
    const match = /\/(\d+)px-([^/]+)$/.exec(parsed.pathname);
    if (!match) return url;
    if (Number(match[1]) <= 250) return url;
    parsed.pathname = parsed.pathname.replace(/\/\d+px-/, "/250px-");
    return parsed.toString();
  } catch {
    return url;
  }
}

export async function coverColorFromUrl(url) {
  if (!url || url.startsWith("/api/og")) return null;

  const response = await fetch(smallThumb(url), {
    headers: {
      "user-agent": UA,
      accept: "image/jpeg,image/png",
    },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`cover colour: HTTP ${response.status}`);

  const mime = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > 6_000_000) throw new Error(`cover colour: image too large (${buffer.length})`);

  let decoded;
  if (mime === "image/jpeg") {
    decoded = jpeg.decode(buffer, { useTArray: true, maxMemoryUsageInMB: 128 });
  } else if (mime === "image/png") {
    decoded = PNG.sync.read(buffer);
  } else {
    // WebP/SVG covers are rare here. Falling back to the slug skin is better
    // than adding a WASM decoder to a build that must stay inside the free tier.
    return null;
  }

  return dominantColorFromPixels(decoded.data, decoded.width, decoded.height);
}
