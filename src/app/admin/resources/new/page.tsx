import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSubjectsForSelect } from "@/db/queries";
import { getAdminSession } from "@/lib/security";
import { createResource } from "@/lib/actions/admin-resources";
import { Button, buttonStyles } from "@/components/ui/button";
import { AdminEmptyState, AdminNotice, AdminPageHeader } from "@/components/admin/admin-ui";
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
      <AdminPageHeader
        eyebrow="Library"
        title="New resource"
        description="The slug comes from the title and the semester from the subject, so both stay consistent with the public shelves. Tags are comma-separated."
      />

      {error ? <AdminNotice tone="danger">{errorCopy}</AdminNotice> : null}

      {subjects.length === 0 ? (
        <AdminEmptyState
          title="No subjects yet"
          action={
            <Link href="/admin/subjects/new" className="text-xs text-lime hover:underline">
              Create the first subject
            </Link>
          }
        >
          Every resource belongs to one subject, so add a subject before adding resources.
        </AdminEmptyState>
      ) : (
        <form
          action={createResource}
          className="space-y-6 border-y border-line py-6"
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
                Chapter <span className="text-muted">(optional)</span>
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
                Topic <span className="text-muted">(optional)</span>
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
              Tags <span className="text-muted">(comma separated)</span>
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
                External link <span className="text-muted">(optional)</span>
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
                YouTube ID <span className="text-muted">(optional)</span>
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
                Channel <span className="text-muted">(optional)</span>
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
                Difficulty <span className="text-muted">(optional)</span>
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
                Recommendation reason <span className="text-muted">(optional)</span>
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
                University <span className="text-muted">(optional)</span>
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
                Exam type <span className="text-muted">(optional)</span>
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
                Academic year <span className="text-muted">(optional)</span>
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
                Max marks <span className="text-muted">(optional)</span>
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
