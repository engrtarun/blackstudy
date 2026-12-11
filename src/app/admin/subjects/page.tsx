import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { listSubjectsForAdmin } from "@/db/admin-queries";
import { getAdminSession } from "@/lib/security";
import { deleteSubject } from "@/lib/actions/admin-subjects";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import {
  AdminEmptyState,
  AdminNotice,
  AdminPageHeader,
} from "@/components/admin/admin-ui";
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
      <AdminPageHeader
        eyebrow="Catalog"
        title="Subjects"
        description="Subjects drive the library shelves, semester filters and exam paper links. A subject can only be deleted once no resource points at it."
        actions={
          <Link href="/admin/subjects/new" className={buttonStyles({ size: "sm" })}>
            <Plus className="size-3.5" aria-hidden />
            New subject
          </Link>
        }
      />

      {done ? (
        <AdminNotice tone="success">
          Subject {done === "created" ? "created" : done === "saved" ? "saved" : "deleted"}.
        </AdminNotice>
      ) : null}
      {error ? <AdminNotice tone="danger">{errorCopy(error, count)}</AdminNotice> : null}

      {groups.length > 0 ? (
        groups.map(([semester, list]) => (
          <section key={semester}>
            <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3">
              <h2 className="font-serif text-2xl text-paper">Semester {semester}</h2>
              <span className="label text-muted">{plural(list.length, "subject")}</span>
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
                      <span className="label text-muted">
                        {subject.programme}
                        {subject.university ? ` · ${subject.university}` : ""}
                      </span>
                    </div>
                    <p className="mt-2 font-serif text-lg text-paper">{subject.name}</p>
                    <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">
                      {subject.description}
                    </p>
                    <p className="label mt-2 text-muted">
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
        <AdminEmptyState
          title="No subjects yet"
          action={
            <Link href="/admin/subjects/new" className="text-xs text-lime hover:underline">
              Create the first subject
            </Link>
          }
        >
          Subjects keep the library shelves and exam links organised.
        </AdminEmptyState>
      )}
    </div>
  );
}
