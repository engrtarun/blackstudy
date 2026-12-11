import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { adminConfig, getAdminSession } from "@/lib/security";
import { AdminLoginForm } from "@/components/forms/admin-login-form";
import { Eyebrow } from "@/components/ui/section";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  if (await getAdminSession()) redirect("/admin");
  const config = await adminConfig();

  return (
    <div className="mx-auto max-w-sm py-4">
      <Eyebrow>Restricted</Eyebrow>
      <h1 className="mt-4 font-serif text-3xl text-paper">Admin sign in</h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        One shared password, no usernames. The signed session lasts eight hours and is scoped to this
        area.
      </p>

      <div className="mt-7 rounded-sm border border-line bg-forest/40 p-5">
        {config.enabled ? (
          <AdminLoginForm />
        ) : (
          <div className="flex gap-3 text-sm leading-relaxed text-[#e7b37a]">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <div>
              <p className="font-medium text-paper">Admin is disabled on this deployment.</p>
              <p className="mt-2 text-muted">
                Set <code className="font-mono text-xs text-paper">ADMIN_PASSWORD</code> (12+
                characters) and{" "}
                <code className="font-mono text-xs text-paper">ADMIN_SESSION_SECRET</code> (24+
                characters) in <code className="font-mono text-xs text-paper">.dev.vars</code> or with{" "}
                <code className="font-mono text-xs text-paper">wrangler secret put</code>. Missing
                configuration fails closed.
              </p>
            </div>
          </div>
        )}
      </div>

      <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted">
        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Login attempts are limited to five per fifteen minutes per IP hash. Cookies are HttpOnly and
        never readable from JavaScript.
      </p>
    </div>
  );
}
