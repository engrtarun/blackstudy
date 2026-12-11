import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { listExamSessions } from "@/db/site-queries";
import { getAdminSession } from "@/lib/security";
import { deletePaper, deleteSession } from "@/lib/actions/admin-exams";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import {
  AdminEmptyState,
  AdminNotice,
  AdminPageHeader,
} from "@/components/admin/admin-ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Exam schedule",
  robots: { index: false, follow: false },
};

const doneMessages: Record<string, string> = {
  session: "Session saved.",
  "session-deleted": "Session and its papers deleted.",
  paper: "Paper added.",
  "paper-deleted": "Paper deleted.",
};

const errorMessages: Record<string, string> = {
  origin: "That request could not be verified. Reload and try again.",
  invalid: "Some fields were not valid. Check the form and try again.",
  missing: "That record no longer exists. Reload the list.",
  subject: "That catalog subject does not exist. Pick one from the list.",
};

export default async function AdminExamsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const done = typeof sp.done === "string" ? sp.done : null;
  const error = typeof sp.error === "string" ? sp.error : null;

  const sessions = await listExamSessions();

  return (
    <div className="space-y-8">
      <AdminPageHeader
        eyebrow="Schedule"
        title="Exam schedule"
        description="Sessions and their papers. The first session feeds the banner, the homepage exam cards and the calendar file."
        actions={
          <Link href="/admin/exams/sessions/new" className={buttonStyles({ size: "sm" })}>
            <Plus className="size-3.5" aria-hidden />
            New session
          </Link>
        }
      />

      {done ? (
        <AdminNotice tone="success">{doneMessages[done] ?? "Saved."}</AdminNotice>
      ) : null}
      {error ? (
        <AdminNotice tone="danger">
          {errorMessages[error] ?? "That action could not be completed. Reload and try again."}
        </AdminNotice>
      ) : null}

      {sessions.length === 0 ? (
        <AdminEmptyState
          title="No sessions yet"
          action={
            <Link href="/admin/exams/sessions/new" className="text-xs text-lime hover:underline">
              Add the first session
            </Link>
          }
        >
          The site falls back to the built-in schedule until a session exists.
        </AdminEmptyState>
      ) : (
        <div className="space-y-6">
          {sessions.map((session) => (
            <section key={session.id} className="rounded-sm border border-line p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="quiet">{session.programme}</Badge>
                    <span className="label text-muted">
                      Semester {session.semester} · {session.timeZone}
                    </span>
                  </div>
                  <h2 className="mt-3 font-serif text-xl leading-snug text-paper">{session.label}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/exams/sessions/${session.id}`}
                    className="label inline-flex items-center gap-1.5 text-paper/60 hover:text-lime"
                  >
                    <Pencil className="size-3" aria-hidden />
                    Edit
                  </Link>
                  <form action={deleteSession}>
                    <input type="hidden" name="id" value={session.id} />
                    <Button type="submit" variant="danger" size="sm">
                      <Trash2 className="size-3" aria-hidden />
                      Delete
                    </Button>
                  </form>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <p className="text-sm text-muted">
                  {session.papers.length} paper{session.papers.length === 1 ? "" : "s"} · deleting the
                  session removes its papers too
                </p>
                <Link
                  href={`/admin/exams/papers/new?session=${session.id}`}
                  className="label inline-flex items-center gap-1.5 text-paper/60 hover:text-lime"
                >
                  <Plus className="size-3" aria-hidden />
                  New paper
                </Link>
              </div>

              {session.papers.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {session.papers.map((paper) => (
                    <li
                      key={paper.id}
                      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-sm border border-line bg-ink px-4 py-3"
                    >
                      <span className="font-mono text-xs text-muted">{paper.date}</span>
                      <span className="font-mono text-xs text-muted">{paper.code}</span>
                      <span className="min-w-0 flex-1 text-sm text-paper">{paper.subject}</span>
                      <span className="font-mono text-xs text-muted">
                        {paper.start}–{paper.end} · {paper.marks} marks · {paper.durationMinutes} min
                      </span>
                      <Link
                        href={`/admin/exams/papers/${paper.id}`}
                        className="label inline-flex items-center gap-1.5 text-paper/60 hover:text-lime"
                      >
                        <Pencil className="size-3" aria-hidden />
                        Edit
                      </Link>
                      <form action={deletePaper}>
                        <input type="hidden" name="id" value={paper.id} />
                        <Button type="submit" variant="danger" size="sm">
                          <Trash2 className="size-3" aria-hidden />
                          Delete
                        </Button>
                      </form>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 border-t border-line pt-4 text-sm text-muted">
                  No papers in this session yet.
                </p>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
