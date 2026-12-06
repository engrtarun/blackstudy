import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { getSubjectForAdmin } from "@/db/admin-queries";
import { getAdminSession } from "@/lib/security";
import { deleteSubject, updateSubject } from "@/lib/actions/admin-subjects";
import { Button, buttonStyles } from "@/components/ui/button";
import { invalidFieldsMessage, subjectFieldLabels } from "@/lib/validation/admin-catalog";
import { formatDate, plural } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit subject",
  robots: { index: false, follow: false },
};

type Params = Promise<{ id: string }>;

function errorCopy(error: string, count: number, fields: string | null) {
  if (error === "in-use") {
    return `This subject still has ${plural(count, "resource")}. Move or delete them first.`;
  }
  if (error === "invalid") return invalidFieldsMessage(fields, subjectFieldLabels);
  if (error === "missing") return "That subject no longer exists.";
  if (error === "save") return "That subject could not be saved right now.";
  if (error === "delete-failed") return "That subject could not be deleted. Reload and try again.";
  if (error === "origin") return "That request could not be verified. Reload and try again.";
  return "That action could not be completed. Reload and check the record.";
}

export default async function EditSubjectPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const { id } = await params;
  const sp = await searchParams;
  const done = typeof sp.done === "string" ? sp.done : null;
  const error = typeof sp.error === "string" ? sp.error : null;
  const fields = typeof sp.fields === "string" ? sp.fields : null;
  const rawCount = typeof sp.count === "string" ? Number(sp.count) : 0;
  const count = Number.isFinite(rawCount) && rawCount > 0 ? rawCount : 0;

  const subject = await getSubjectForAdmin(id);
  if (!subject) redirect("/admin/subjects?error=missing");

  return (
    <div className="space-y-8">
      <div>
        <p className="label text-muted/60">
          <Link href="/admin/subjects" className="hover:text-paper">
            Subjects
          </Link>{" "}
          · {subject.code}
        </p>
        <h1 className="mt-2 font-serif text-3xl text-paper md:text-4xl">{subject.name}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Slug <span className="font-mono text-paper/70">{subject.slug}</span> is the public URL and
          is never changed here. Created {formatDate(subject.createdAt)}.
        </p>
      </div>

      {done ? (
        <div className="flex gap-3 rounded-sm border border-lime/30 bg-lime/5 px-4 py-3 text-sm text-paper">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />
          {done === "saved"
            ? "Subject saved."
            : done === "deleted"
              ? "Subject deleted."
              : "Subject updated."}
        </div>
      ) : null}
      {error ? (
        <div className="flex gap-3 rounded-sm border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {errorCopy(error, count, fields)}
        </div>
      ) : null}

      <form
        action={updateSubject}
        className="space-y-5 rounded-lg border border-line bg-forest/30 p-5"
      >
        <input type="hidden" name="id" value={subject.id} />
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="subject-name" className="field-label mb-2 block">
              Name
            </label>
            <input
              id="subject-name"
              name="name"
              type="text"
              required
              maxLength={120}
              defaultValue={subject.name}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="subject-code" className="field-label mb-2 block">
              Code
            </label>
            <input
              id="subject-code"
              name="code"
              type="text"
              required
              maxLength={40}
              defaultValue={subject.code}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="subject-programme" className="field-label mb-2 block">
              Programme
            </label>
            <input
              id="subject-programme"
              name="programme"
              type="text"
              required
              maxLength={60}
              defaultValue={subject.programme}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="subject-university" className="field-label mb-2 block">
              University <span className="text-muted/60">(optional)</span>
            </label>
            <input
              id="subject-university"
              name="university"
              type="text"
              maxLength={120}
              defaultValue={subject.university ?? ""}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="subject-semester" className="field-label mb-2 block">
              Semester
            </label>
            <input
              id="subject-semester"
              name="semester"
              type="number"
              min={1}
              max={30}
              required
              defaultValue={subject.semester}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="subject-syllabus" className="field-label mb-2 block">
              Official syllabus URL <span className="text-muted/60">(optional)</span>
            </label>
            <input
              id="subject-syllabus"
              name="syllabusUrl"
              type="url"
              inputMode="url"
              maxLength={2000}
              defaultValue={subject.syllabusUrl ?? ""}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="subject-year" className="field-label mb-2 block">
              Academic year <span className="text-muted/60">(optional)</span>
            </label>
            <input
              id="subject-year"
              name="academicYear"
              type="text"
              maxLength={20}
              defaultValue={subject.academicYear ?? ""}
              className="field"
            />
          </div>
        </div>

        <div>
          <label htmlFor="subject-description" className="field-label mb-2 block">
            Description
          </label>
          <textarea
            id="subject-description"
            name="description"
            required
            maxLength={2000}
            rows={4}
            defaultValue={subject.description}
            className="field resize-y"
          />
        </div>

        <label className="flex items-start gap-2.5">
          <input
            type="checkbox"
            name="indexable"
            defaultChecked={subject.indexable}
            className="mt-0.5 size-4 accent-lime"
          />
          <span>
            <span className="field-label block">Let search engines index this subject</span>
            <span className="mt-1 block text-sm text-muted">
              Turn this off for an empty or unverified subject. The page stays live for
              anyone with the link; it just leaves the sitemap and gets noindex.
            </span>
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <Button type="submit">Save changes</Button>
          <Link href="/admin/subjects" className={buttonStyles({ variant: "ghost" })}>
            Back to subjects
          </Link>
        </div>
      </form>

      <section className="rounded-lg border border-line bg-forest/30 p-5">
        <h2 className="font-serif text-xl text-paper">Delete this subject</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Deleting works only while no resource points here. The public page
          <span className="font-mono text-paper/70"> /subjects/{subject.slug}</span> stops working
          immediately and cannot be restored.
        </p>
        <form action={deleteSubject} className="mt-4">
          <input type="hidden" name="id" value={subject.id} />
          <Button type="submit" variant="danger" size="sm">
            Delete subject
          </Button>
        </form>
      </section>
    </div>
  );
}
