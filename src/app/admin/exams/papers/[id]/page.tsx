import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Trash2 } from "lucide-react";
import { getExamPaper, listExamSessions, listSubjectSlugOptions } from "@/db/site-queries";
import { getAdminSession } from "@/lib/security";
import { deletePaper } from "@/lib/actions/admin-exams";
import { Button } from "@/components/ui/button";
import { AdminNotice, AdminPageHeader } from "@/components/admin/admin-ui";
import { PaperForm } from "../../form-fields";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit exam paper",
  robots: { index: false, follow: false },
};

export default async function EditPaperPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");
  const { id } = await params;
  const paper = await getExamPaper(id);
  if (!paper) notFound();

  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : null;

  const [sessions, subjects] = await Promise.all([listExamSessions(), listSubjectSlugOptions()]);
  const session = sessions.find((item) => item.id === paper.sessionId) ?? sessions[0];
  if (!session) notFound();

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <AdminPageHeader
        eyebrow="Exam schedule"
        title={paper.subject}
        description={`${paper.code} · ${paper.date} · ${paper.start}–${paper.end}`}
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
              : "Some fields were not valid. Check the form and try again."}
        </AdminNotice>
      ) : null}
      <div className="rounded-sm border border-line p-5">
        <PaperForm paper={paper} sessionId={session.id} subjects={subjects} />
      </div>

      <div className="rounded-sm border border-[#5c3029] bg-[#2a1714] p-5">
        <h2 className="font-serif text-xl text-paper">Delete this paper</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#f0c5ba]">
          The row is removed from the schedule. Reviews and library entries are not touched.
        </p>
        <form action={deletePaper} className="mt-4">
          <input type="hidden" name="id" value={paper.id} />
          <Button type="submit" variant="danger" size="sm">
            <Trash2 className="size-3" aria-hidden />
            Delete paper
          </Button>
        </form>
      </div>
    </div>
  );
}
