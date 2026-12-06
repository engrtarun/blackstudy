import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { getAdminSession } from "@/lib/security";
import { createSubject } from "@/lib/actions/admin-subjects";
import { Button, buttonStyles } from "@/components/ui/button";
import { invalidFieldsMessage, subjectFieldLabels } from "@/lib/validation/admin-catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New subject",
  robots: { index: false, follow: false },
};

export default async function NewSubjectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : null;
  const fields = typeof sp.fields === "string" ? sp.fields : null;

  const errorCopy =
    error === "invalid"
      ? invalidFieldsMessage(fields, subjectFieldLabels)
      : error === "save"
        ? "That subject could not be saved right now. Check the fields and try again."
        : error === "origin"
          ? "That request could not be verified. Reload and try again."
          : "That subject could not be created. Reload and try again.";

  return (
    <div className="space-y-8">
      <div>
        <p className="label text-muted/60">Catalog</p>
        <h1 className="mt-2 font-serif text-3xl text-paper md:text-4xl">New subject</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          The slug is generated from the name and stays fixed afterwards, so pick the name you want
          in the URL. Code, programme, and semester decide where the subject sits in the shelves.
        </p>
      </div>

      {error ? (
        <div className="flex gap-3 rounded-sm border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {errorCopy}
        </div>
      ) : null}

      <form action={createSubject} className="space-y-5 rounded-lg border border-line bg-forest/30 p-5">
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
              placeholder="Database Management Systems"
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
              placeholder="BCA-301"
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
              defaultValue="BCA"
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
              placeholder="State university"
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
              defaultValue={1}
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
              placeholder="https://university.edu/syllabus/bca-301.pdf"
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
              placeholder="2026-27"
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
            placeholder="What the subject covers, and which papers or units sit under it."
            className="field resize-y"
          />
        </div>

        <label className="flex items-start gap-2.5">
          <input
            type="checkbox"
            name="indexable"
            defaultChecked
            className="mt-0.5 size-4 accent-lime"
          />
          <span>
            <span className="field-label block">Let search engines index this subject</span>
            <span className="mt-1 block text-sm text-muted">
              Leave this on once the page has real content. Turn it off for an empty or
              unverified subject instead of deleting it.
            </span>
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <Button type="submit">Create subject</Button>
          <Link href="/admin/subjects" className={buttonStyles({ variant: "ghost" })}>
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
