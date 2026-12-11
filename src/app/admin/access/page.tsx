import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getEnv } from "@/db";
import { getAdminSession } from "@/lib/security";
import { AdminFactGrid, AdminPageHeader, AdminPanel } from "@/components/admin/admin-ui";
import { OperatorModes } from "@/components/admin/operator-modes";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Access",
  robots: { index: false, follow: false },
};

export default async function AdminAccessPage() {
  if (!(await getAdminSession())) redirect("/admin/login");

  const env = await getEnv();
  const passwordReady = (env.ADMIN_PASSWORD?.length ?? 0) >= 12;
  const secretReady = (env.ADMIN_SESSION_SECRET?.length ?? 0) >= 24;

  return (
    <div className="space-y-8">
      <AdminPageHeader
        eyebrow="Operators"
        title="Access"
        description="Who can act on this site, and with what limits. Two switches: the human operator is on for this session; the AI operator is built but cannot be switched on."
        actions={
          <Link href="/admin/audit" className="text-xs text-muted hover:text-lime">
            Audit ledger →
          </Link>
        }
      />

      <OperatorModes />

      <AdminPanel
        title="Human session"
        description="There is no admin user row to look up. The credential is the Worker secret, checked on every sign-in."
      >
        <AdminFactGrid
          className="sm:grid-cols-3"
          items={[
            {
              label: "Operator password",
              value: passwordReady ? "Configured" : "Missing or short",
              hint: passwordReady ? "12 characters or more" : "Set 12+ characters",
            },
            {
              label: "Session secret",
              value: secretReady ? "Configured" : "Missing or short",
              hint: secretReady ? "24 characters or more" : "Set 24+ characters",
            },
            {
              label: "Session lifetime",
              value: "8 hours",
              hint: "HttpOnly · SameSite=Lax",
            },
          ]}
        />
        <p className="mt-4 max-w-2xl text-xs leading-5 text-muted">
          Rotating either secret signs out every existing session, including the AI operator once it
          exists. Member roles stay <span className="font-mono text-paper">member</span>,{" "}
          <span className="font-mono text-paper">trusted</span> and{" "}
          <span className="font-mono text-paper">banned</span> — there is no hidden superuser.
        </p>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs">
          <Link href="/admin/ops" className="text-muted hover:text-lime">
            Secret rotation →
          </Link>
          <Link href="/admin/integrations" className="text-muted hover:text-lime">
            Integration credentials →
          </Link>
        </div>
      </AdminPanel>
    </div>
  );
}
