import type { NextRequest } from "next/server";
import { videoDownloadUrl } from "@/lib/github-videos";
import { isVideoFileName, videoMimeFor } from "@/lib/video-assets";

export const dynamic = "force-dynamic";

type Params = Promise<{ name: string }>;

/** Headers a media element needs from the upstream asset. */
const FORWARD = [
  "content-length",
  "content-range",
  "accept-ranges",
  "etag",
  "last-modified",
] as const;

/**
 * Same-origin stream for GitHub Release videos.
 *
 * The feed never talks to github.com directly: a range-capable proxy keeps
 * `<video>` seeking working, keeps the GitHub release URL (and the repo) out of
 * the page source, and lets the browser cache one origin. Asset names are
 * immutable (timestamped at upload), so the response is cached forever.
 */
async function serve(request: NextRequest, name: string) {
  const decoded = (() => {
    try {
      return decodeURIComponent(name);
    } catch {
      return null;
    }
  })();
  if (!decoded || !isVideoFileName(decoded)) {
    return new Response("Not found", { status: 404 });
  }

  const upstreamUrl = await videoDownloadUrl(decoded);
  if (!upstreamUrl) return new Response("Not found", { status: 404 });

  const range = request.headers.get("range");
  const method = request.method === "HEAD" ? "HEAD" : "GET";

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, {
      method,
      headers: range ? { Range: range } : undefined,
      redirect: "follow",
      cache: "no-store",
    });
  } catch {
    return new Response("Video is temporarily unavailable.", { status: 502 });
  }

  if (upstream.status === 416) {
    const headers = new Headers();
    const contentRange = upstream.headers.get("content-range");
    if (contentRange) headers.set("Content-Range", contentRange);
    headers.set("Accept-Ranges", "bytes");
    return new Response(null, { status: 416, headers });
  }
  if (!upstream.ok) {
    return new Response("Video is temporarily unavailable.", {
      status: upstream.status === 404 ? 404 : 502,
    });
  }

  const headers = new Headers();
  for (const key of FORWARD) {
    const value = upstream.headers.get(key);
    if (value) headers.set(key, value);
  }
  headers.set(
    "Content-Type",
    upstream.headers.get("content-type") ?? videoMimeFor(decoded),
  );
  // Deliberately no Content-Disposition: media elements must stream, not
  // download. GitHub serves release assets as attachments by default.
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Cross-Origin-Resource-Policy", "same-origin");

  return new Response(method === "HEAD" ? null : upstream.body, {
    status: upstream.status === 206 ? 206 : 200,
    headers,
  });
}

export async function GET(request: NextRequest, ctx: { params: Params }) {
  const { name } = await ctx.params;
  return serve(request, name);
}

export async function HEAD(request: NextRequest, ctx: { params: Params }) {
  const { name } = await ctx.params;
  return serve(request, name);
}
