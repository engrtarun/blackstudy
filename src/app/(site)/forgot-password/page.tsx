import type { Metadata } from "next";
import { sanitizeNextPath } from "@/lib/auth";
import { getTurnstileSiteKey } from "@/lib/security";
import { ForgotPasswordForm } from "@/components/forms/password-reset-forms";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Reset your BlackStudy password with a code sent to your Gmail address.",
  robots: { index: false, follow: false },
};

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const nextPath = sanitizeNextPath(
    typeof sp.next === "string" ? sp.next : undefined,
    "/articles",
  );
  const siteKey = await getTurnstileSiteKey();

  return (
    <section className="px-5 py-12 md:px-10 md:py-16">
      <div className="mx-auto max-w-md">
        <p className="eyebrow">Account recovery</p>
        <h1 className="mt-3 font-serif text-3xl tracking-[-0.02em] text-paper md:text-4xl">
          Forgot password
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Enter the Gmail address linked to your account. We will email a 6-digit code
          so you can choose a new password.
        </p>

        <div className="mt-6 rounded-lg border border-line bg-forest/40 p-5 md:p-6">
          <ForgotPasswordForm
            // eslint-disable-next-line react-hooks/purity
            startedAt={Date.now()}
            siteKey={siteKey}
            nextPath={nextPath}
          />
        </div>
      </div>
    </section>
  );
}
