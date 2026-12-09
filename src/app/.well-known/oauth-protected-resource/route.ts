import { protectedResourceMetadata } from "@/lib/creator/oauth";

export const dynamic = "force-dynamic";

/**
 * GET /.well-known/oauth-protected-resource — root fallback for RFC 9728.
 *
 * The canonical document for this resource lives at
 * `/.well-known/oauth-protected-resource/mcp/creator`, which is what the 401
 * challenge advertises. Some MCP clients probe the bare origin first; serving
 * the same document there keeps them from concluding the server has no
 * metadata and giving up.
 */
export function GET() {
  return Response.json(protectedResourceMetadata(), {
    headers: {
      "cache-control": "public, max-age=300",
      "access-control-allow-origin": "*",
      "x-content-type-options": "nosniff",
    },
  });
}
