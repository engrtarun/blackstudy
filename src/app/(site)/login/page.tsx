import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, sanitizeNextPath } from "@/lib/auth";
import { getGoogleOAuthConfig } from "@/lib/google-oauth";
import { getTurnstileSiteKey } from "@/lib/security";
import { AuthStage } from "@/components/auth/auth-stage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your BlackStudy author account to write and manage study articles.",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const nextPath = sanitizeNextPath(typeof sp.next === "string" ? sp.next : undefined, "/articles");
  const oauthError = typeof sp.error === "string" ? sp.error : undefined;
  const allowAccountSwitch = sp.switch === "1";
  const [user, siteKey, googleConfig] = await Promise.all([
    getCurrentUser(),
    getTurnstileSiteKey(),
    getGoogleOAuthConfig(),
  ]);
  if (user && !allowAccountSwitch) redirect(nextPath);

  return (
    <AuthStage
      initialMode="login"
      nextPath={nextPath}
      // eslint-disable-next-line react-hooks/purity
      startedAt={Date.now()}
      siteKey={siteKey}
      googleEnabled={googleConfig.enabled}
      oauthError={oauthError}
      allowAccountSwitch={allowAccountSwitch}
    />
  );
}
