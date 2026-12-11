import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { listExamSessions, listSubjectSlugOptions } from "@/db/site-queries";
import { getAdminSession } from "@/lib/security";
import { AdminNotice, AdminPageHeader } from "@/components/admin/admin-ui";
import { PaperForm } from "../../form-fields";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New exam paper",
  robots: { index: false, follow: false },
};

export default async function NewPaperPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : null;
  const wanted = typeof sp.session === "string" ? sp.session : null;

  const [sessions, subjects] = await Promise.all([listExamSessions(), listSubjectSlugOptions()]);
  if (sessions.length === 0) notFound();
  const session = sessions.find((item) => item.id === wanted) ?? sessions[0];

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <AdminPageHeader
        eyebrow="Exam schedule"
        title="New paper"
        description={`Added to ${session.label}.`}
        actions={
          <Link href="/admin/exams" className="text-xs text-muted hover:text-lime">
            All sessions
          </Link>
        }
      />
      {error ? (
        <AdminNotice tone="danger">
          {error === "origin"
            ? "That request could not be verified. Reload and try again."
            : error === "subject"
              ? "That catalog subject does not exist. Pick one from the list."
              : error === "session"
                ? "Choose an existing session for this paper."
                : "Some fields were not valid. Check the form and try again."}
        </AdminNotice>
      ) : null}
      <div className="rounded-sm border border-line p-5">
        <PaperForm sessionId={session.id} subjects={subjects} />
      </div>
    </div>
  );
}
