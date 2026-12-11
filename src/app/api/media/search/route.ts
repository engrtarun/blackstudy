import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { normalizeSearchQuery, searchMedia, type MediaSearchKind } from "@/lib/media-search";
import { getClientIp, rateLimit } from "@/lib/security";

export const dynamic = "force-dynamic";

/**
 * Licensed image/GIF search for the article editor. Runs server-side so the
 * browser never talks to Openverse directly, and multiply-searched queries are
 * throttled per account + IP (the upstream anonymous tier is shared).
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to search images." }, { status: 401 });
  }

  const url = new URL(request.url);
  const query = normalizeSearchQuery(url.searchParams.get("q") ?? "");
  if (query.length < 2) {
    return NextResponse.json(
      { error: "Type at least two characters to search." },
      { status: 400 },
    );
  }

  const kind: MediaSearchKind = url.searchParams.get("kind") === "gif" ? "gif" : "photo";

  const ip = await getClientIp();
  const limit = await rateLimit("media-search", `${user.id}:${ip}`, 60, 3600);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Search limit reached. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
      },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  try {
    const result = await searchMedia(query, kind, AbortSignal.timeout(9000));
    return NextResponse.json(result, {
      headers: { "Cache-Control": "private, max-age=300" },
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "Image search is unavailable right now. Paste a direct image link or upload a file instead.",
      },
      { status: 502 },
    );
  }
}
