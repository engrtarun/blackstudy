import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createUserSession, sanitizeNextPath } from "@/lib/auth";
import {
  findOrCreateGoogleUser,
  getGoogleOAuthConfig,
  GOOGLE_OAUTH_COOKIE,
  isGoogleOAuthHostAllowed,
  resolveGoogleCallbackUrl,
  sanitizeGooglePicture,
} from "@/lib/google-oauth";
import { captureServerEvent } from "@/lib/posthog-server";
import { safeEqual } from "@/lib/security";

export const dynamic = "force-dynamic";

const encoder = new TextEncoder();

function loginErrorRedirect(
  origin: string,
  code: string,
  nextPath?: string,
  allowAccountSwitch = false,
) {
  const target = new URL("/login", origin);
  target.searchParams.set("error", code);
  const safeNext = sanitizeNextPath(nextPath, "/articles");
  if (safeNext !== "/articles") target.searchParams.set("next", safeNext);
  if (allowAccountSwitch) target.searchParams.set("switch", "1");
  return NextResponse.redirect(target);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const store = await cookies();
  const rawCookie = store.get(GOOGLE_OAUTH_COOKIE)?.value;
  let saved: {
    state?: string;
    codeVerifier?: string;
    nextPath?: string;
    allowAccountSwitch?: boolean;
  } = {};
  try {
    saved = rawCookie ? JSON.parse(rawCookie) as typeof saved : {};
  } catch {
    saved = {};
  }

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
    return loginErrorRedirect(url.origin, "google_cancelled", saved.nextPath, saved.allowAccountSwitch);
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || !rawCookie) {
    return loginErrorRedirect(url.origin, "google_state", saved.nextPath, saved.allowAccountSwitch);
  }

  if (
    !saved.state ||
    !saved.codeVerifier ||
    !safeEqual(encoder.encode(state), encoder.encode(saved.state))
  ) {
    return loginErrorRedirect(url.origin, "google_state", saved.nextPath, saved.allowAccountSwitch);
  }

  const config = await getGoogleOAuthConfig();
  if (!config.enabled) {
    return loginErrorRedirect(url.origin, "google_unconfigured", saved.nextPath, saved.allowAccountSwitch);
  }

  if (!isGoogleOAuthHostAllowed(request, config.siteUrl)) {
    return loginErrorRedirect(url.origin, "google_preview", saved.nextPath, saved.allowAccountSwitch);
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
      return loginErrorRedirect(url.origin, "google_failed", saved.nextPath, saved.allowAccountSwitch);
    }

    const tokenData = (await tokenResponse.json()) as { access_token?: string };
    accessToken = tokenData.access_token ?? "";
  } catch {
    return loginErrorRedirect(url.origin, "google_failed", saved.nextPath, saved.allowAccountSwitch);
  }

  if (!accessToken) {
    return loginErrorRedirect(url.origin, "google_failed", saved.nextPath, saved.allowAccountSwitch);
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
      return loginErrorRedirect(url.origin, "google_failed", saved.nextPath, saved.allowAccountSwitch);
    }
    profile = (await userInfoResponse.json()) as typeof profile;
  } catch {
    return loginErrorRedirect(url.origin, "google_failed", saved.nextPath, saved.allowAccountSwitch);
  }

  if (!profile.sub || !profile.email || profile.email_verified !== true) {
    return loginErrorRedirect(url.origin, "google_unverified", saved.nextPath, saved.allowAccountSwitch);
  }

  if (!profile.email.trim().toLowerCase().endsWith("@gmail.com")) {
    return loginErrorRedirect(url.origin, "gmail_only", saved.nextPath, saved.allowAccountSwitch);
  }

  let result: Awaited<ReturnType<typeof findOrCreateGoogleUser>>;
  try {
    result = await findOrCreateGoogleUser({
      googleId: profile.sub,
      email: profile.email,
      name: profile.name ?? "",
      avatarUrl: sanitizeGooglePicture(profile.picture),
    });
  } catch {
    return loginErrorRedirect(url.origin, "google_failed", saved.nextPath, saved.allowAccountSwitch);
  }

  if (result.conflict || !result.userId) {
    return loginErrorRedirect(url.origin, "google_account_conflict", saved.nextPath, saved.allowAccountSwitch);
  }

  if (result.banned) {
    return loginErrorRedirect(url.origin, "banned", saved.nextPath, saved.allowAccountSwitch);
  }

  try {
    await createUserSession(result.userId, "google");
  } catch {
    return loginErrorRedirect(url.origin, "google_failed", saved.nextPath, saved.allowAccountSwitch);
  }
  await captureServerEvent({
    distinctId: result.userId,
    event: "user_logged_in",
    properties: { method: "google" },
  });
  const destination = sanitizeNextPath(saved.nextPath, "/write");
  // A Google-only account has no password to fall back on. Send it to the gate
  // before the requested page so losing Google access never locks it out.
  if (!result.hasPassword) {
    const gate = new URL("/start", url.origin);
    gate.searchParams.set("next", destination);
    return NextResponse.redirect(gate);
  }
  return NextResponse.redirect(new URL(destination, url.origin));
}
