import { NextRequest, NextResponse } from "next/server";
import { apiRateLimit } from "@/lib/api/response";
import { creatorEndpoints, registerClient, validateRedirectUri } from "@/lib/creator/oauth";
import { isRecord } from "@/lib/mcp/protocol";

export const dynamic = "force-dynamic";

/**
 * POST /mcp/creator/register — OAuth 2.1 Dynamic Client Registration (RFC 7591).
 *
 * MCP clients (mcp-remote, Claude, Cursor, Gemini connectors) call this when
 * they only have a server URL, exactly like the spec's discovery flow. Open
 * registration is safe here because a client_id alone grants nothing: the user
 * still has to approve on the consent screen, and every redirect URI is
 * validated against the https/loopback rules before it is stored.
 */

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  "x-content-type-options": "nosniff",
} as const;

export async function POST(request: NextRequest) {
  const limited = await apiRateLimit("mcp:register", 10, 60);
  if (limited) return limited;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "invalid_client_metadata", error_description: "Expected a JSON body." },
      { status: 400, headers: CORS },
    );
  }
  if (!isRecord(payload)) {
    return NextResponse.json(
      { error: "invalid_client_metadata", error_description: "Object body required." },
      { status: 400, headers: CORS },
    );
  }

  const name =
    typeof payload.client_name === "string" && payload.client_name.trim()
      ? payload.client_name
      : "Unnamed MCP client";

  const redirectUrisRaw = Array.isArray(payload.redirect_uris)
    ? payload.redirect_uris.filter((uri): uri is string => typeof uri === "string")
    : typeof payload.redirect_uri === "string"
      ? [payload.redirect_uri]
      : [];
  if (redirectUrisRaw.length === 0) {
    return NextResponse.json(
      {
        error: "invalid_redirect_uri",
        error_description: "redirect_uris must contain at least one https or loopback http URI.",
      },
      { status: 400, headers: CORS },
    );
  }
  for (const uri of redirectUrisRaw) {
    const issue = validateRedirectUri(uri);
    if (issue) {
      return NextResponse.json(
        { error: "invalid_redirect_uri", error_description: `${issue} (${uri})` },
        { status: 400, headers: CORS },
      );
    }
  }

  const grantTypes = Array.isArray(payload.grant_types)
    ? payload.grant_types.filter((g): g is string => typeof g === "string")
    : [];
  if (grantTypes.some((g) => g !== "authorization_code" && g !== "refresh_token")) {
    return NextResponse.json(
      { error: "invalid_client_metadata", error_description: "Only authorization_code and refresh_token are supported." },
      { status: 400, headers: CORS },
    );
  }

  const tokenEndpointAuth =
    typeof payload.token_endpoint_auth_method === "string"
      ? payload.token_endpoint_auth_method
      : "none";
  if (tokenEndpointAuth !== "none" && tokenEndpointAuth !== "client_secret_post") {
    return NextResponse.json(
      {
        error: "invalid_client_metadata",
        error_description: "token_endpoint_auth_method must be none or client_secret_post.",
      },
      { status: 400, headers: CORS },
    );
  }

  const result = await registerClient({
    name,
    redirectUris: redirectUrisRaw.slice(0, 10),
    confidential: tokenEndpointAuth === "client_secret_post",
  });

  const endpoints = creatorEndpoints();
  return NextResponse.json(
    {
      client_id: result.client.id,
      ...(result.clientSecret ? { client_secret: result.clientSecret } : {}),
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: result.client.name,
      redirect_uris: result.client.redirectUris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: tokenEndpointAuth,
      scope: "articles:read articles:write articles:publish calendar:read calendar:write",
      client_uri: endpoints.serviceDocs,
      logo_uri: `${endpoints.issuer}/creator-mcp/blackstudy-icon-512.png`,
    },
    { status: 201, headers: { ...CORS, "cache-control": "no-store" } },
  );
}

export function GET() {
  return new Response("Dynamic client registration. POST JSON client metadata.", {
    status: 405,
    headers: { ...CORS, allow: "POST, OPTIONS", "content-type": "text/plain; charset=utf-8" },
  });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
