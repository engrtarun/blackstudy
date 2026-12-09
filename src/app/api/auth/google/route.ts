import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { sanitizeNextPath } from "@/lib/auth";
import {
  getGoogleOAuthConfig,
  GOOGLE_OAUTH_COOKIE,
  isGoogleOAuthHostAllowed,
  pkceChallenge,
  randomOAuthToken,
  resolveGoogleCallbackUrl,
} from "@/lib/google-oauth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const nextPath = sanitizeNextPath(url.searchParams.get("next"), "/write");
  const allowAccountSwitch = url.searchParams.get("switch") === "1";
  const config = await getGoogleOAuthConfig();

  if (!config.enabled) {
    const target = new URL("/login", url.origin);
    target.searchParams.set("error", "google_unconfigured");
    if (nextPath) target.searchParams.set("next", nextPath);
    if (allowAccountSwitch) target.searchParams.set("switch", "1");
    return NextResponse.redirect(target);
  }

  // Preview deployments share the production OAuth client but not the state
  // cookie host. Fail with a readable message instead of a silent loop.
  if (!isGoogleOAuthHostAllowed(request, config.siteUrl)) {
    const target = new URL("/login", url.origin);
    target.searchParams.set("error", "google_preview");
    target.searchParams.set("next", nextPath);
    if (allowAccountSwitch) target.searchParams.set("switch", "1");
    return NextResponse.redirect(target);
  }

  const state = randomOAuthToken(24);
  const codeVerifier = randomOAuthToken(32);
  const codeChallenge = await pkceChallenge(codeVerifier);
  const redirectUri = resolveGoogleCallbackUrl(request, config.siteUrl);

  const host = request.headers.get("host") ?? "";
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const store = await cookies();
  store.set(
    GOOGLE_OAUTH_COOKIE,
    JSON.stringify({
      state,
      codeVerifier,
      nextPath,
      allowAccountSwitch,
    }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: !local,
      path: "/api/auth/google",
      maxAge: 60 * 10,
    },
  );

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", config.clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("code_challenge", codeChallenge);
  authUrl.searchParams.set("code_challenge_method", "S256");
  authUrl.searchParams.set("prompt", "select_account");

  return NextResponse.redirect(authUrl);
}
