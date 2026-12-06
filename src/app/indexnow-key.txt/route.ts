import { indexNowKey } from "@/lib/indexnow";

export const dynamic = "force-dynamic";

/**
 * /indexnow-key.txt — proof of ownership for IndexNow.
 *
 * The file must contain exactly the key, with no extra text. A missing or
 * malformed key returns 404 so the endpoint never publishes a placeholder that
 * could be mistaken for a real key.
 */
export async function GET() {
  const key = indexNowKey();
  if (!key) {
    return new Response("Not configured.\n", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }

  return new Response(`${key}\n`, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600",
      "x-content-type-options": "nosniff",
    },
  });
}
