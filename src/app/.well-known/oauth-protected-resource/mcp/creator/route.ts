import { protectedResourceMetadata } from "@/lib/creator/oauth";

export const dynamic = "force-dynamic";

/**
 * GET /.well-known/oauth-protected-resource/mcp/creator — RFC 9728 metadata
 * for the protected resource at /mcp/creator.
 *
 * MCP clients discover the authorization server from here after the 401
 * `WWW-Authenticate: resource_metadata=…` challenge. The path form
 * (well-known inserted between host and resource path) is the one RFC 9728
 * specifies for a resource that lives under a path.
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
