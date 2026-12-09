import { authorizationServerMetadata } from "@/lib/creator/oauth";

export const dynamic = "force-dynamic";

/**
 * GET /.well-known/openid-configuration — Gemini's second probe.
 *
 * Google's Connected Apps guide says the Gemini console tries
 * `/.well-known/oauth-authorization-server` first, then this URL. We are not
 * an OIDC provider, but the required fields are the same RFC 8414 document;
 * serving it here means a client that only knows the older path still
 * discovers the authorization server instead of failing the integration.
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
