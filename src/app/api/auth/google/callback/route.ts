import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createUserSession, sanitizeNextPath } from "@/lib/auth";
import {
  findOrCreateGoogleUser,
  getGoogleOAuthConfig,
  GOOGLE_OAUTH_COOKIE,
  resolveGoogleCallbackUrl,
  sanitizeGooglePicture,
} from "@/lib/google-oauth";
import { safeEqual } from "@/lib/security";

export const dynamic = "force-dynamic";

const encoder = new TextEncoder();

function loginErrorRedirect(origin: string, code: string) {
  const target = new URL("/login", origin);
  target.searchParams.set("error", code);
  return NextResponse.redirect(target);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const store = await cookies();
  const rawCookie = store.get(GOOGLE_OAUTH_COOKIE)?.value;

  const host = request.headers.get("host") ?? "";
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  // Clear the short-lived OAuth state cookie immediately (one-time use).
  store.set(GOOGLE_OAUTH_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: !local,
    path: "/api/auth/google",
    maxAge: 0,
  });

  if (url.searchParams.get("error")) {
    return loginErrorRedirect(url.origin, "google_cancelled");
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || !rawCookie) {
    return loginErrorRedirect(url.origin, "google_state");
  }

  let saved: { state?: string; codeVerifier?: string; nextPath?: string };
  try {
    saved = JSON.parse(rawCookie) as typeof saved;
  } catch {
    return loginErrorRedirect(url.origin, "google_state");
  }

  if (
    !saved.state ||
    !saved.codeVerifier ||
    !safeEqual(encoder.encode(state), encoder.encode(saved.state))
  ) {
    return loginErrorRedirect(url.origin, "google_state");
  }

  const config = await getGoogleOAuthConfig();
  if (!config.enabled) {
    return loginErrorRedirect(url.origin, "google_unconfigured");
  }

  const redirectUri = resolveGoogleCallbackUrl(request, config.siteUrl);

  let accessToken = "";
  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: saved.codeVerifier,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!tokenResponse.ok) {
      return loginErrorRedirect(url.origin, "google_failed");
    }

    const tokenData = (await tokenResponse.json()) as { access_token?: string };
    accessToken = tokenData.access_token ?? "";
  } catch {
    return loginErrorRedirect(url.origin, "google_failed");
  }

  if (!accessToken) {
    return loginErrorRedirect(url.origin, "google_failed");
  }

  let profile: {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };
  try {
    const userInfoResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!userInfoResponse.ok) {
      return loginErrorRedirect(url.origin, "google_failed");
    }
    profile = (await userInfoResponse.json()) as typeof profile;
  } catch {
    return loginErrorRedirect(url.origin, "google_failed");
  }

  if (!profile.sub || !profile.email || profile.email_verified !== true) {
    return loginErrorRedirect(url.origin, "google_unverified");
  }

  if (!profile.email.trim().toLowerCase().endsWith("@gmail.com")) {
    return loginErrorRedirect(url.origin, "gmail_only");
  }

  const result = await findOrCreateGoogleUser({
    googleId: profile.sub,
    email: profile.email,
    name: profile.name ?? "",
    avatarUrl: sanitizeGooglePicture(profile.picture),
  });

  if (result.banned) {
    return loginErrorRedirect(url.origin, "banned");
  }

  await createUserSession(result.userId);
  const destination = sanitizeNextPath(saved.nextPath, "/write");
  return NextResponse.redirect(new URL(destination, url.origin));
}
