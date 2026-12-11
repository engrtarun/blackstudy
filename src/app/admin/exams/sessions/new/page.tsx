import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/security";
import { AdminNotice, AdminPageHeader } from "@/components/admin/admin-ui";
import { SessionForm } from "../../form-fields";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New exam session",
  robots: { index: false, follow: false },
};

export default async function NewSessionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : null;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <AdminPageHeader
        eyebrow="Schedule"
        title="New session"
        description="One session is one exam period. Add its papers after the session exists."
      />
      {error ? (
        <AdminNotice tone="danger">
          {error === "origin"
            ? "That request could not be verified. Reload and try again."
            : "Some fields were not valid. Check the form and try again."}
        </AdminNotice>
      ) : null}
      <div className="rounded-sm border border-line p-5">
        <SessionForm />
      </div>
    </div>
  );
}
