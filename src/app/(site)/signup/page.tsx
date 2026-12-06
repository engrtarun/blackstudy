import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, sanitizeNextPath } from "@/lib/auth";
import { getGoogleOAuthConfig } from "@/lib/google-oauth";
import { getTurnstileSiteKey } from "@/lib/security";
import { AuthStage } from "@/components/auth/auth-stage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create a free BlackStudy account to publish articles with images, GIFs and links.",
  robots: { index: false, follow: false },
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const nextPath = sanitizeNextPath(typeof sp.next === "string" ? sp.next : undefined, "/write");
  const oauthError = typeof sp.error === "string" ? sp.error : undefined;
  const [user, siteKey, googleConfig] = await Promise.all([
    getCurrentUser(),
    getTurnstileSiteKey(),
    getGoogleOAuthConfig(),
  ]);
  if (user) redirect(nextPath);

  return (
    <AuthStage
      initialMode="signup"
      nextPath={nextPath}
      // eslint-disable-next-line react-hooks/purity
      startedAt={Date.now()}
      siteKey={siteKey}
      googleEnabled={googleConfig.enabled}
      oauthError={oauthError}
    />
  );
}
