import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { getAdminResourceById } from "@/db/admin-queries";
import { getSubjectsForSelect } from "@/db/queries";
import { getAdminSession } from "@/lib/security";
import { deleteResource, updateResource } from "@/lib/actions/admin-resources";
import { Button, buttonStyles } from "@/components/ui/button";
import { ProvenanceFields } from "@/components/admin/provenance-fields";
import { invalidFieldsMessage, resourceFieldLabels } from "@/lib/validation/admin-catalog";
import { formatDate, kindLabel, parseTags, plural } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit resource",
  robots: { index: false, follow: false },
};

type Params = Promise<{ id: string }>;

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

function errorCopy(error: string, count: number, fields: string | null) {
  if (error === "has-reviews") {
    return `This resource still has ${plural(count, "review")}. Review history is protected, so it cannot be deleted.`;
  }
  if (error === "invalid") return invalidFieldsMessage(fields, resourceFieldLabels);
  if (error === "missing") return "That resource no longer exists.";
  if (error === "subject") return "Choose a subject from the list.";
  if (error === "save") return "That resource could not be saved right now.";
  if (error === "delete-failed") return "That resource could not be deleted. Reload and try again.";
  if (error === "origin") return "That request could not be verified. Reload and try again.";
  return "That action could not be completed. Reload and check the record.";
}

export default async function EditResourcePage({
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

  const detail = await getAdminResourceById(id);
  if (!detail) redirect("/admin/resources?error=missing");
  const resource = detail.resource;
  const subjects = await getSubjectsForSelect();

  return (
    <div className="space-y-8">
      <div>
        <p className="label text-muted/60">
          <Link href="/admin/resources" className="hover:text-paper">
            Resources
          </Link>{" "}
          · {kindLabel(resource.kind)}
        </p>
        <h1 className="mt-2 font-serif text-3xl text-paper md:text-4xl">{resource.title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Slug <span className="font-mono text-paper/70">{resource.slug}</span> is the public URL
          and is never changed here. Created {formatDate(resource.createdAt)} · updated{" "}
          {formatDate(resource.updatedAt)} · {plural(detail.reviewCount, "review")}.
        </p>
      </div>

      {done ? (
        <div className="flex gap-3 rounded-sm border border-lime/30 bg-lime/5 px-4 py-3 text-sm text-paper">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />
          {done === "saved"
            ? "Resource saved."
            : done === "deleted"
              ? "Resource deleted."
              : "Resource updated."}
        </div>
      ) : null}
      {error ? (
        <div className="flex gap-3 rounded-sm border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {errorCopy(error, count, fields)}
        </div>
      ) : null}

      <form
        action={updateResource}
        className="space-y-6 rounded-lg border border-line bg-forest/30 p-5"
      >
        <input type="hidden" name="id" value={resource.id} />

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="resource-kind" className="field-label mb-2 block">
              Kind
            </label>
            <select id="resource-kind" name="kind" defaultValue={resource.kind} className="field">
              {KINDS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="resource-subject" className="field-label mb-2 block">
              Subject <span className="text-muted/60">(semester follows the subject)</span>
            </label>
            <select
              id="resource-subject"
              name="subjectId"
              required
              defaultValue={resource.subjectId}
              className="field"
            >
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
            defaultValue={resource.title}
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
            defaultValue={resource.description}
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
              defaultValue={resource.chapter ?? ""}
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
              defaultValue={resource.topic ?? ""}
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
            defaultValue={parseTags(resource.tags).join(", ")}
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
              defaultValue={resource.externalUrl ?? ""}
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
              defaultValue={resource.youtubeId ?? ""}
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
              defaultValue={resource.channel ?? ""}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="resource-difficulty" className="field-label mb-2 block">
              Difficulty <span className="text-muted/60">(optional)</span>
            </label>
            <select
              id="resource-difficulty"
              name="difficulty"
              defaultValue={resource.difficulty ?? ""}
              className="field"
            >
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
              defaultValue={resource.recommendationReason ?? ""}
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
              defaultValue={resource.university ?? ""}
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
              defaultValue={resource.examType ?? ""}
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
              defaultValue={resource.academicYear ?? ""}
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
              defaultValue={resource.maxMarks ?? ""}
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
              defaultValue={resource.contributorName}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="resource-status" className="field-label mb-2 block">
              Status
            </label>
            <select
              id="resource-status"
              name="status"
              defaultValue={resource.status}
              className="field"
            >
              <option value="published">Published</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        </div>

        <ProvenanceFields resource={resource} />

        <label className="flex items-center gap-2.5">
          <input
            type="checkbox"
            name="featured"
            defaultChecked={resource.featured}
            className="size-4 accent-lime"
            aria-label="Feature this resource"
          />
          <span className="field-label">Feature on the homepage</span>
        </label>

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <Button type="submit">Save changes</Button>
          <Link href="/admin/resources" className={buttonStyles({ variant: "ghost" })}>
            Back to resources
          </Link>
        </div>
      </form>

      <section className="rounded-lg border border-line bg-forest/30 p-5">
        <h2 className="font-serif text-xl text-paper">Delete this resource</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          {detail.reviewCount > 0
            ? `This resource has ${plural(detail.reviewCount, "review")}, and review history is protected. It cannot be deleted until those reviews are gone.`
            : "No reviews are attached, so deleting is permanent. The public page stops working immediately and cannot be restored."}
        </p>
        <form action={deleteResource} className="mt-4">
          <input type="hidden" name="id" value={resource.id} />
          <Button type="submit" variant="danger" size="sm">
            Delete resource
          </Button>
        </form>
      </section>
    </div>
  );
}
