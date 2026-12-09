import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { creatorEndpoints } from "@/lib/creator/oauth";
import { authorizeFormValues, issueCodeForUser } from "@/lib/creator/consent";
import { rateLimit, requestIsSameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

/**
 * POST /mcp/creator/authorize/confirm — the consent submit.
 *
 * The AI client's OAuth flow lands the user on GET /mcp/creator/authorize
 * (the consent page), which posts here. The user signs in with the existing
 * BlackStudy session, confirms once, and is redirected back to the client
 * with a single-use PKCE code. This is the only moment a human ever touches
 * the flow; everything after runs headless.
 */
export async function POST(request: NextRequest) {
  // The session cookie authorizes this POST, so a cross-site form must never
  // reach it. Browsers always send Origin on form posts; a missing header is
  // treated as foreign rather than trusted.
  if (!requestIsSameOrigin(request)) {
    return new Response("Invalid request origin.", {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  const referer = request.headers.get("referer");
  const fallbackNext = "/mcp/creator/authorize";
  let nextPath = fallbackNext;
  if (referer) {
    try {
      nextPath = new URL(referer).pathname || fallbackNext;
    } catch {
      // A malformed Referer must not break sign-in; fall back to the consent page.
    }
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(
      new URL(`/login?next=${encodeURIComponent(nextPath)}`, request.url),
      303,
    );
  }

  const limited = await rateLimit("creator-consent", user.id, 20, 3600);
  if (!limited.allowed) {
    return new Response("Too many authorization attempts. Try again later.", {
      status: 429,
      headers: { "retry-after": String(limited.retryAfterSeconds) },
    });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return badRequest("Malformed form body.");
  }
  const payload: Record<string, unknown> = {};
  for (const [key, value] of form.entries()) payload[key] = value;

  const values = authorizeFormValues(payload);
  if (!values.ok) return badRequest(values.error);

  const result = await issueCodeForUser(user.id, values.values);
  if (!result.ok) {
    // Per RFC 6749 §4.1.2.1 the redirect back to the client is the right
    // failure channel for user-facing problems; only malformed requests stay here.
    return badRequest(result.error);
  }

  return NextResponse.redirect(result.redirect, 303);
}

/** The consent page owns GET; this path only accepts the form POST. */
export function GET() {
  return NextResponse.redirect(creatorEndpoints().serviceDocs, 303);
}

function badRequest(message: string) {
  return new Response(message, {
    status: 400,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
