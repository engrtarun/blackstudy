import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { getSubjectsForSelect } from "@/db/queries";
import { getAdminSession } from "@/lib/security";
import { createResource } from "@/lib/actions/admin-resources";
import { Button, buttonStyles } from "@/components/ui/button";
import { ProvenanceFields } from "@/components/admin/provenance-fields";
import { invalidFieldsMessage, resourceFieldLabels } from "@/lib/validation/admin-catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New resource",
  robots: { index: false, follow: false },
};

const KINDS = [
  { value: "note", label: "Notes" },
  { value: "paper", label: "Question paper" },
  { value: "video", label: "Video" },
  { value: "resource", label: "Book or reference" },
] as const;

const DIFFICULTIES = [
  { value: "", label: "Not set" },
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
] as const;

export default async function NewResourcePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : null;
  const fields = typeof sp.fields === "string" ? sp.fields : null;
  const subjects = await getSubjectsForSelect();

  const errorCopy =
    error === "invalid"
      ? invalidFieldsMessage(fields, resourceFieldLabels)
      : error === "subject"
        ? "Choose a subject from the list."
        : error === "save"
          ? "That resource could not be saved right now. Check the fields and try again."
          : error === "origin"
            ? "That request could not be verified. Reload and try again."
            : "That resource could not be created. Reload and try again.";

  return (
    <div className="space-y-8">
      <div>
        <p className="label text-muted/60">Library</p>
        <h1 className="mt-2 font-serif text-3xl text-paper md:text-4xl">New resource</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          The slug comes from the title and the semester comes from the subject, so both stay
          consistent with the public shelves. Tags are a comma-separated list.
        </p>
      </div>

      {error ? (
        <div className="flex gap-3 rounded-sm border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {errorCopy}
        </div>
      ) : null}

      {subjects.length === 0 ? (
        <p className="rounded-sm border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
          Create a subject first. Every resource belongs to one.
        </p>
      ) : (
        <form
          action={createResource}
          className="space-y-6 rounded-lg border border-line bg-forest/30 p-5"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="resource-kind" className="field-label mb-2 block">
                Kind
              </label>
              <select id="resource-kind" name="kind" defaultValue="note" className="field">
                {KINDS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="resource-subject" className="field-label mb-2 block">
                Subject
              </label>
              <select id="resource-subject" name="subjectId" required defaultValue="" className="field">
                <option value="" disabled>
                  Choose a subject
                </option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    Sem {subject.semester} · {subject.code} · {subject.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="resource-title" className="field-label mb-2 block">
              Title
            </label>
            <input
              id="resource-title"
              name="title"
              type="text"
              required
              maxLength={120}
              placeholder="Unit 3 normalisation notes with solved examples"
              className="field"
            />
          </div>

          <div>
            <label htmlFor="resource-description" className="field-label mb-2 block">
              Description
            </label>
            <textarea
              id="resource-description"
              name="description"
              required
              maxLength={2000}
              rows={4}
              placeholder="What it covers and why it is worth opening."
              className="field resize-y"
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="resource-chapter" className="field-label mb-2 block">
                Chapter <span className="text-muted/60">(optional)</span>
              </label>
              <input
                id="resource-chapter"
                name="chapter"
                type="text"
                maxLength={160}
                placeholder="Unit 3"
                className="field"
              />
            </div>
            <div>
              <label htmlFor="resource-topic" className="field-label mb-2 block">
                Topic <span className="text-muted/60">(optional)</span>
              </label>
              <input
                id="resource-topic"
                name="topic"
                type="text"
                maxLength={200}
                placeholder="BCNF decomposition"
                className="field"
              />
            </div>
          </div>

          <div>
            <label htmlFor="resource-tags" className="field-label mb-2 block">
              Tags <span className="text-muted/60">(comma separated)</span>
            </label>
            <input
              id="resource-tags"
              name="tags"
              type="text"
              maxLength={800}
              placeholder="normalisation, bcnf, unit 3"
              className="field"
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="resource-url" className="field-label mb-2 block">
                External link <span className="text-muted/60">(optional)</span>
              </label>
              <input
                id="resource-url"
                name="externalUrl"
                type="url"
                inputMode="url"
                maxLength={2000}
                placeholder="https://example.edu/notes/unit-3.pdf"
                className="field"
              />
            </div>
            <div>
              <label htmlFor="resource-youtube" className="field-label mb-2 block">
                YouTube ID <span className="text-muted/60">(optional)</span>
              </label>
              <input
                id="resource-youtube"
                name="youtubeId"
                type="text"
                maxLength={40}
                placeholder="dQw4w9WgXcQ"
                className="field"
              />
            </div>
            <div>
              <label htmlFor="resource-channel" className="field-label mb-2 block">
                Channel <span className="text-muted/60">(optional)</span>
              </label>
              <input
                id="resource-channel"
                name="channel"
                type="text"
                maxLength={120}
                placeholder="Channel name"
                className="field"
              />
            </div>
            <div>
              <label htmlFor="resource-difficulty" className="field-label mb-2 block">
                Difficulty <span className="text-muted/60">(optional)</span>
              </label>
              <select id="resource-difficulty" name="difficulty" defaultValue="" className="field">
                {DIFFICULTIES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="resource-reason" className="field-label mb-2 block">
                Recommendation reason <span className="text-muted/60">(optional)</span>
              </label>
              <input
                id="resource-reason"
                name="recommendationReason"
                type="text"
                maxLength={600}
                placeholder="Why a student should open this one first"
                className="field"
              />
            </div>
            <div>
              <label htmlFor="resource-university" className="field-label mb-2 block">
                University <span className="text-muted/60">(optional)</span>
              </label>
              <input
                id="resource-university"
                name="university"
                type="text"
                maxLength={120}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="resource-exam-type" className="field-label mb-2 block">
                Exam type <span className="text-muted/60">(optional)</span>
              </label>
              <input
                id="resource-exam-type"
                name="examType"
                type="text"
                maxLength={80}
                placeholder="End semester"
                className="field"
              />
            </div>
            <div>
              <label htmlFor="resource-year" className="field-label mb-2 block">
                Academic year <span className="text-muted/60">(optional)</span>
              </label>
              <input
                id="resource-year"
                name="academicYear"
                type="number"
                min={1900}
                max={2100}
                placeholder="2025"
                className="field"
              />
            </div>
            <div>
              <label htmlFor="resource-marks" className="field-label mb-2 block">
                Max marks <span className="text-muted/60">(optional)</span>
              </label>
              <input
                id="resource-marks"
                name="maxMarks"
                type="number"
                min={1}
                max={1000}
                placeholder="100"
                className="field"
              />
            </div>
            <div>
              <label htmlFor="resource-contributor" className="field-label mb-2 block">
                Contributor
              </label>
              <input
                id="resource-contributor"
                name="contributorName"
                type="text"
                maxLength={40}
                defaultValue="Maintainers"
                className="field"
              />
            </div>
            <div>
              <label htmlFor="resource-status" className="field-label mb-2 block">
                Status
              </label>
              <select id="resource-status" name="status" defaultValue="published" className="field">
                <option value="published">Published</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          <ProvenanceFields />

          <label className="flex items-center gap-2.5">
            <input
              type="checkbox"
              name="featured"
              className="size-4 accent-lime"
              aria-label="Feature this resource"
            />
            <span className="field-label">Feature on the homepage</span>
          </label>

          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
            <Button type="submit">Create resource</Button>
            <Link href="/admin/resources" className={buttonStyles({ variant: "ghost" })}>
              Cancel
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
