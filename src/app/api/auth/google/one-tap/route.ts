import { NextResponse } from "next/server";
import { createUserSession, sanitizeNextPath } from "@/lib/auth";
import {
  findOrCreateGoogleUser,
  getGoogleOAuthConfig,
  isGoogleOAuthHostAllowed,
  sanitizeGooglePicture,
} from "@/lib/google-oauth";

export const dynamic = "force-dynamic";

type TokenInfoResponse = {
  iss?: string;
  aud?: string;
  sub?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  picture?: string;
  exp?: string;
};

/**
 * Verifies a Google Identity Services One Tap ID token server-side and creates
 * the exact same session as the standard Google OAuth callback.
 */
export async function POST(request: Request) {
  const config = await getGoogleOAuthConfig();
  if (!config.enabled || !config.clientId) {
    return NextResponse.json({ error: "Google sign-in is not configured." }, { status: 404 });
  }

  if (!isGoogleOAuthHostAllowed(request, config.siteUrl)) {
    return NextResponse.json({ error: "Google sign-in is not allowed on this host." }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as {
    credential?: unknown;
    nextPath?: unknown;
  } | null;

  const credential = typeof body?.credential === "string" ? body.credential.trim() : "";
  if (!credential || credential.length > 4096) {
    return NextResponse.json({ error: "Missing Google credential." }, { status: 400 });
  }

  let info: TokenInfoResponse;
  try {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
      { signal: AbortSignal.timeout(10_000) },
    );
    if (!res.ok) {
      return NextResponse.json({ error: "Could not verify Google sign-in." }, { status: 401 });
    }
    info = (await res.json()) as TokenInfoResponse;
  } catch {
    return NextResponse.json({ error: "Could not reach Google verification." }, { status: 502 });
  }

  const validIssuer =
    info.iss === "https://accounts.google.com" || info.iss === "accounts.google.com";
  const verifiedEmail = info.email_verified === true || info.email_verified === "true";
  const expSeconds = Number(info.exp ?? 0);
  const notExpired = Number.isFinite(expSeconds) && expSeconds * 1000 > Date.now();

  if (!validIssuer || info.aud !== config.clientId || !notExpired) {
    return NextResponse.json({ error: "Invalid Google token." }, { status: 401 });
  }

  if (!info.sub || !info.email || !verifiedEmail) {
    return NextResponse.json({ error: "Verified Google email required." }, { status: 401 });
  }

  if (!info.email.trim().toLowerCase().endsWith("@gmail.com")) {
    return NextResponse.json(
      { error: "Only @gmail.com accounts are supported." },
      { status: 400 },
    );
  }

  const result = await findOrCreateGoogleUser({
    googleId: info.sub,
    email: info.email,
    name: info.name ?? "",
    avatarUrl: sanitizeGooglePicture(info.picture),
  });

  if (result.conflict || !result.userId) {
    return NextResponse.json(
      { error: "Account conflict. Please sign in with your password." },
      { status: 409 },
    );
  }

  if (result.banned) {
    return NextResponse.json({ error: "This account is suspended." }, { status: 403 });
  }

  await createUserSession(result.userId, "google");

  const rawNext = typeof body?.nextPath === "string" ? body.nextPath : "/articles";
  const destination = sanitizeNextPath(rawNext, "/articles");
  const redirectTo = result.hasPassword
    ? destination
    : `/start?next=${encodeURIComponent(destination)}`;

  return NextResponse.json({ ok: true, redirectTo });
}
