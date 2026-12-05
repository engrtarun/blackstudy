import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2, Pencil, Plus, Trash2 } from "lucide-react";
import { listExamSessions } from "@/db/site-queries";
import { getAdminSession } from "@/lib/security";
import { deletePaper, deleteSession } from "@/lib/actions/admin-exams";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label text-muted/60">Schedule</p>
          <h1 className="mt-2 font-serif text-3xl text-paper md:text-4xl">Exam schedule</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Sessions and their papers. The site uses the first session for the banner, the
            homepage exam cards and the calendar file.
          </p>
        </div>
        <Link
          href="/admin/exams/sessions/new"
          className="inline-flex h-10 items-center gap-2 rounded-sm bg-lime px-4 text-sm font-medium text-ink transition-colors hover:bg-paper"
        >
          <Plus className="size-4" aria-hidden />
          New session
        </Link>
      </div>

      {done ? (
        <div className="flex gap-3 rounded-sm border border-lime/30 bg-lime/5 px-4 py-3 text-sm text-paper">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />
          {doneMessages[done] ?? "Saved."}
        </div>
      ) : null}
      {error ? (
        <div className="flex gap-3 rounded-sm border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {errorMessages[error] ?? "That action could not be completed. Reload and try again."}
        </div>
      ) : null}

      {sessions.length === 0 ? (
        <p className="rounded-sm border border-dashed border-line px-4 py-12 text-center text-sm text-muted">
          No sessions yet. The site falls back to the built-in schedule until one exists.
        </p>
      ) : (
        <div className="space-y-6">
          {sessions.map((session) => (
            <section key={session.id} className="rounded-lg border border-line bg-forest/30 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="quiet">{session.programme}</Badge>
                    <span className="label text-muted/50">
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
                <p className="mt-4 rounded-sm border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
                  No papers yet.
                </p>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
