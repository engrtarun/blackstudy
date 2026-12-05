import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2, Plus } from "lucide-react";
import { listSubjectsForAdmin } from "@/db/admin-queries";
import { getAdminSession } from "@/lib/security";
import { deleteSubject } from "@/lib/actions/admin-subjects";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { plural } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Subjects",
  robots: { index: false, follow: false },
};

function errorCopy(error: string, count: number) {
  if (error === "in-use") {
    return `This subject still has ${plural(count, "resource")}. Move or delete them first.`;
  }
  if (error === "missing") return "That subject no longer exists.";
  if (error === "delete-failed") return "That subject could not be deleted. Reload and try again.";
  if (error === "save") return "That subject could not be saved right now.";
  if (error === "origin") return "That request could not be verified. Reload and try again.";
  if (error === "invalid") return "Some fields need attention. Check the form and try again.";
  return "That action could not be completed. Reload and check the record.";
}

export default async function AdminSubjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const done = typeof sp.done === "string" ? sp.done : null;
  const error = typeof sp.error === "string" ? sp.error : null;
  const rawCount = typeof sp.count === "string" ? Number(sp.count) : 0;
  const count = Number.isFinite(rawCount) && rawCount > 0 ? rawCount : 0;

  const subjects = await listSubjectsForAdmin();

  const bySemester = new Map<number, typeof subjects>();
  for (const subject of subjects) {
    const bucket = bySemester.get(subject.semester);
    if (bucket) bucket.push(subject);
    else bySemester.set(subject.semester, [subject]);
  }
  const groups = [...bySemester.entries()].sort((a, b) => a[0] - b[0]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label text-muted/60">Catalog</p>
          <h1 className="mt-2 font-serif text-3xl text-paper md:text-4xl">Subjects</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Subjects drive the library shelves, the semester filters, and the exam paper links. A
            subject can only be deleted once no resource points at it.
          </p>
        </div>
        <Link href="/admin/subjects/new" className={buttonStyles({ size: "sm" })}>
          <Plus className="size-3.5" aria-hidden />
          New subject
        </Link>
      </div>

      {done ? (
        <div className="flex gap-3 rounded-sm border border-lime/30 bg-lime/5 px-4 py-3 text-sm text-paper">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />
          Subject {done === "created" ? "created" : done === "saved" ? "saved" : "deleted"}.
        </div>
      ) : null}
      {error ? (
        <div className="flex gap-3 rounded-sm border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {errorCopy(error, count)}
        </div>
      ) : null}

      {groups.length > 0 ? (
        groups.map(([semester, list]) => (
          <section key={semester}>
            <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3">
              <h2 className="font-serif text-2xl text-paper">Semester {semester}</h2>
              <span className="label text-muted/50">{plural(list.length, "subject")}</span>
            </div>
            <ul>
              {list.map((subject) => (
                <li
                  key={subject.id}
                  className="flex flex-wrap items-start justify-between gap-4 border-b border-line py-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="quiet">{subject.code}</Badge>
                      <span className="label text-muted/50">
                        {subject.programme}
                        {subject.university ? ` · ${subject.university}` : ""}
                      </span>
                    </div>
                    <p className="mt-2 font-serif text-lg text-paper">{subject.name}</p>
                    <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">
                      {subject.description}
                    </p>
                    <p className="label mt-2 text-muted/60">
                      {plural(subject.resourceCount, "resource")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/admin/subjects/${subject.id}`}
                      className={buttonStyles({ variant: "outline", size: "sm" })}
                    >
                      Edit
                    </Link>
                    <form action={deleteSubject}>
                      <input type="hidden" name="id" value={subject.id} />
                      <Button type="submit" variant="danger" size="sm">
                        Delete
                      </Button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <p className="rounded-sm border border-dashed border-line px-4 py-12 text-center text-sm text-muted">
          No subjects yet. Create the first one to start the catalog.
        </p>
      )}
    </div>
  );
}
