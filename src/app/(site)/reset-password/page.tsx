import type { Metadata } from "next";
import Link from "next/link";
import { sanitizeNextPath } from "@/lib/auth";
import { ResetPasswordForm } from "@/components/forms/password-reset-forms";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Choose a new password for your BlackStudy account.",
  robots: { index: false, follow: false },
};

const CHALLENGE_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const challengeId = typeof sp.challenge === "string" ? sp.challenge : "";
  const nextPath = sanitizeNextPath(
    typeof sp.next === "string" ? sp.next : undefined,
    "/articles",
  );
  const validChallenge = CHALLENGE_RE.test(challengeId);

  return (
    <section className="px-5 py-12 md:px-10 md:py-16">
      <div className="mx-auto max-w-md">
        <p className="eyebrow">Account recovery</p>
        <h1 className="mt-3 font-serif text-3xl tracking-[-0.02em] text-paper md:text-4xl">
          Choose a new password
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Enter the 6-digit code from the email and pick a new password. This also signs
          out every other device.
        </p>

        <div className="mt-6 rounded-lg border border-line bg-forest/40 p-5 md:p-6">
          {validChallenge ? (
            <ResetPasswordForm challengeId={challengeId} nextPath={nextPath} />
          ) : (
            <div className="space-y-4">
              <p role="status" className="text-sm text-muted">
                This reset link is missing its code. Request a fresh email to continue.
              </p>
              <Link
                href="/forgot-password"
                className="inline-flex text-sm font-medium text-lime hover:underline"
              >
                Request a reset code
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
