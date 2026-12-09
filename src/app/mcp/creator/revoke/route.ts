import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { creatorAccessTokens } from "@/db/schema";
import { apiRateLimit } from "@/lib/api/response";
import {
  auditCreatorEvent,
  clientSecretMatches,
  getClient,
  revokeTokenRow,
} from "@/lib/creator/oauth";
import { sha256Hex } from "@/lib/security";

export const dynamic = "force-dynamic";

/**
 * POST /mcp/creator/revoke — RFC 7009 token revocation.
 *
 * Google's Connected Apps platform calls this when a user disconnects the
 * custom app from Gemini, so a disconnected app must lose access
 * immediately rather than when its access token happens to expire. Unknown
 * tokens still return 200 per the RFC — the caller learns nothing about
 * whether a token existed.
 */

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization",
  "x-content-type-options": "nosniff",
} as const;

export async function POST(request: NextRequest) {
  const limited = await apiRateLimit("mcp:revoke", 30, 60);
  if (limited) return limited;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "invalid_request", error_description: "Expected a form body." },
      { status: 400, headers: CORS },
    );
  }

  const read = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? value.trim() : "";
  };

  const token = read("token");
  const hint = read("token_type_hint");
  const clientId = read("client_id");
  const clientSecret = read("client_secret") || undefined;

  if (!token) {
    return NextResponse.json(
      { error: "invalid_request", error_description: "token is required." },
      { status: 400, headers: CORS },
    );
  }

  // A client authenticating for revocation must prove it owns the token's
  // client; a public client (no secret) passes with just its client_id.
  if (clientId) {
    const client = await getClient(clientId);
    if (!client) {
      return NextResponse.json(
        { error: "invalid_client", error_description: "Unknown client." },
        { status: 401, headers: CORS },
      );
    }
    if (!(await clientSecretMatches(client, clientSecret))) {
      return NextResponse.json(
        { error: "invalid_client", error_description: "Client authentication failed." },
        { status: 401, headers: CORS },
      );
    }
  }

  try {
    const db = await getDb();
    const hash = await sha256Hex(token);
    const [row] = await db
      .select({ id: creatorAccessTokens.id, userId: creatorAccessTokens.userId, clientId: creatorAccessTokens.clientId })
      .from(creatorAccessTokens)
      .where(eq(creatorAccessTokens.tokenHash, hash))
      .limit(1);

    if (row && (!clientId || row.clientId === clientId)) {
      await revokeTokenRow(row.id, row.userId);
      await auditCreatorEvent({
        userId: row.userId,
        event: "token_revoked",
        detail: `rfc7009 · ${hint || "unspecified hint"}`,
      });
      // Revoking a refresh token takes that client's other live tokens with
      // it so a disconnected app cannot keep writing on an old access token.
      if ((hint === "refresh_token" || token.startsWith("bs_rt_")) && row.clientId) {
        const now = new Date().toISOString();
        await db
          .update(creatorAccessTokens)
          .set({ revokedAt: now })
          .where(and(eq(creatorAccessTokens.clientId, row.clientId), isNull(creatorAccessTokens.revokedAt)));
      }
    }
  } catch {
    // RFC 7009: revocation errors are not reported to the caller.
  }

  return new Response(null, { status: 200, headers: CORS });
}

export function GET() {
  return new Response("Token revocation endpoint. POST token=…", {
    status: 405,
    headers: { ...CORS, allow: "POST, OPTIONS", "content-type": "text/plain; charset=utf-8" },
  });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
