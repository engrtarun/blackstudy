import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Trash2 } from "lucide-react";
import { getExamSession } from "@/db/site-queries";
import { getAdminSession } from "@/lib/security";
import { deleteSession } from "@/lib/actions/admin-exams";
import { Button } from "@/components/ui/button";
import { AdminNotice, AdminPageHeader } from "@/components/admin/admin-ui";
import { SessionForm } from "../../form-fields";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit exam session",
  robots: { index: false, follow: false },
};

export default async function EditSessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");
  const { id } = await params;
  const session = await getExamSession(id);
  if (!session) notFound();

  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : null;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <AdminPageHeader
        eyebrow="Exam schedule"
        title={session.label}
        description={`${session.programme} · Semester ${session.semester} · ${session.timeZone}`}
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
            : "Some fields were not valid. Check the form and try again."}
        </AdminNotice>
      ) : null}
      <div className="rounded-sm border border-line p-5">
        <SessionForm session={session} />
      </div>

      <div className="rounded-sm border border-[#5c3029] bg-[#2a1714] p-5">
        <h2 className="font-serif text-xl text-paper">Delete this session</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#f0c5ba]">
          Deleting removes the session and every paper in it. The site falls back to the built-in
          schedule if no sessions remain.
        </p>
        <form action={deleteSession} className="mt-4">
          <input type="hidden" name="id" value={session.id} />
          <Button type="submit" variant="danger" size="sm">
            <Trash2 className="size-3" aria-hidden />
            Delete session
          </Button>
        </form>
      </div>
    </div>
  );
}
