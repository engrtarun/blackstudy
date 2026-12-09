import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  auditCreatorEvent,
  createPersonalToken,
  listPersonalTokens,
  revokePersonalToken,
} from "@/lib/creator/oauth";
import { rateLimit, requestIsSameOrigin as sameOriginRequest } from "@/lib/security";

export const dynamic = "force-dynamic";

/**
 * Personal access tokens for the Creator MCP.
 *
 * The OAuth 2.1 flow is the primary path (Gemini, ChatGPT, Claude). This
 * endpoint exists for clients that cannot run the browser dance: a student
 * generates one token, pastes it into a local MCP config, and can revoke it
 * from the same page. The raw token is shown exactly once; only its sha256
 * hash is stored.
 *
 * Session cookies authorize these calls, so the origin check is mandatory:
 * without it another site could mint a token on a logged-in user's behalf.
 */

function privateJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return privateJson({ error: "Unauthorized" }, 401);

  const tokens = await listPersonalTokens(user.id);
  return privateJson({ data: tokens });
}

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) {
    return privateJson({ error: "Invalid request origin." }, 403);
  }
  const user = await getCurrentUser();
  if (!user) return privateJson({ error: "Unauthorized" }, 401);
  if (user.role === "banned") return privateJson({ error: "Account is restricted." }, 403);

  const limited = await rateLimit("creator-pat", user.id, 10, 3600);
  if (!limited.allowed) {
    return privateJson(
      { error: "Too many tokens created this hour. Try again later." },
      429,
    );
  }

  const token = await createPersonalToken(user.id);
  await auditCreatorEvent({
    userId: user.id,
    event: "pat_granted",
    detail: "created from /creator-mcp",
  });

  return privateJson({ data: { token } }, 201);
}

export async function DELETE(request: Request) {
  if (!sameOriginRequest(request)) {
    return privateJson({ error: "Invalid request origin." }, 403);
  }
  const user = await getCurrentUser();
  if (!user) return privateJson({ error: "Unauthorized" }, 401);

  let body: { id?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return privateJson({ error: "Invalid JSON payload." }, 400);
  }
  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!id) return privateJson({ error: "Token id is required." }, 400);

  const revoked = await revokePersonalToken(user.id, id);
  if (!revoked) return privateJson({ error: "Token not found." }, 404);
  return privateJson({ data: { id, revoked: true } });
}
