import { authorizationServerMetadata } from "@/lib/creator/oauth";

export const dynamic = "force-dynamic";

/**
 * GET /.well-known/oauth-authorization-server — RFC 8414 metadata.
 *
 * Gemini's Connected Apps console probes this exact URL first (top-level
 * issuer) and fails the integration if it is not a 200 JSON document with
 * `authorization_endpoint`, `token_endpoint`, `response_types_supported`
 * containing "code", and a `registration_endpoint`. See Google's OAuth 2.1
 * implementation guide for the Connected Apps Platform.
 */
export function GET() {
  return Response.json(authorizationServerMetadata(), {
    headers: {
      "cache-control": "public, max-age=300",
      "access-control-allow-origin": "*",
      "x-content-type-options": "nosniff",
    },
  });
}
