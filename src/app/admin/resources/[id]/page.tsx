import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2, Trash2 } from "lucide-react";
import { getAdminResourceById } from "@/db/admin-queries";
import { getPaperSolutionsForResource, getSyllabusUnits } from "@/db/catalog-queries";
import { getSubjectsForSelect } from "@/db/queries";
import { getAdminSession } from "@/lib/security";
import { deleteResource, updateResource } from "@/lib/actions/admin-resources";
import { createPaperSolution, deletePaperSolution } from "@/lib/actions/admin-academic";
import { evaluateResourceQuality } from "@/lib/content-quality";
import { findDuplicateResources } from "@/lib/duplicate-detection";
import { Badge } from "@/components/ui/badge";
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
  const [subjects, units, solutions, duplicates] = await Promise.all([
    getSubjectsForSelect(),
    getSyllabusUnits(resource.subjectId),
    getPaperSolutionsForResource(resource.id),
    findDuplicateResources({
      excludeId: resource.id,
      title: resource.title,
      externalUrl: resource.externalUrl,
      youtubeId: resource.youtubeId,
      subjectId: resource.subjectId,
    }),
  ]);
  const quality = evaluateResourceQuality(resource);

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

      {duplicates.length > 0 ? (
        <div className="rounded-lg border border-[#e6b36a]/40 bg-[#2a2114] p-4 text-sm text-[#f5d59c]">
          <p className="font-medium">Possible duplicate resources detected ({duplicates.length})</p>
          <ul className="mt-2 space-y-1 text-xs">
            {duplicates.map((dup) => (
              <li key={dup.id}>
                <Link href={`/admin/resources/${dup.id}`} className="underline hover:text-lime">
                  {dup.title}
                </Link>{" "}
                ({dup.reason.replace("_", " ")} · {dup.status})
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="rounded-lg border border-line bg-forest/35 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="field-label">Content Quality Gate (#31)</p>
            <p className="text-xs text-muted">
              {quality.passedCount} / {quality.total} checks passed ({quality.scorePct}%)
            </p>
          </div>
          <Badge tone={quality.passedCount >= 6 ? "lime" : "neutral"}>{quality.grade}</Badge>
        </div>
        <ul className="grid gap-1.5 text-xs sm:grid-cols-2">
          {quality.checks.map((chk) => (
            <li key={chk.key} className="flex items-center gap-2 text-muted">
              <span className={chk.passed ? "text-lime" : "text-[#e6b36a]"}>
                {chk.passed ? "✓" : "•"}
              </span>
              <span className={chk.passed ? "text-paper/90" : "text-muted"}>{chk.label}</span>
            </li>
          ))}
        </ul>
      </div>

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
            <div>
              <label htmlFor="resource-syllabus-unit" className="field-label mb-2 block">
                Syllabus unit <span className="text-muted/60">(optional)</span>
              </label>
              <select
                id="resource-syllabus-unit"
                name="syllabusUnitId"
                defaultValue={resource.syllabusUnitId ?? ""}
                className="field"
              >
                <option value="">Whole subject / unmapped</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.academicYear} · Unit {u.unitNumber}: {u.title}
                  </option>
                ))}
              </select>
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

      <section className="rounded-lg border border-line bg-forest/30 p-5 space-y-5">
        <div>
          <p className="label text-muted/60">Paper-Solution Mapping (#14)</p>
          <h2 className="mt-1 font-serif text-xl text-paper">
            Worked solutions &amp; marking schemes ({solutions.length})
          </h2>
        </div>

        {solutions.length > 0 ? (
          <ul className="divide-y divide-line rounded border border-line bg-ink/40">
            {solutions.map((sol) => (
              <li key={sol.id} className="flex items-start justify-between gap-4 p-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap gap-2 text-xs">
                    <Badge tone="lime">{sol.solutionType.replace("_", " ")}</Badge>
                    {sol.examYear ? <Badge>{sol.examYear}</Badge> : null}
                  </div>
                  <p className="font-serif text-base text-paper">{sol.title}</p>
                  <p className="truncate text-xs text-muted">{sol.solutionUrl}</p>
                </div>
                <form action={deletePaperSolution}>
                  <input type="hidden" name="resourceId" value={resource.id} />
                  <input type="hidden" name="solutionId" value={sol.id} />
                  <Button type="submit" variant="ghost" size="sm" aria-label="Delete paper solution">
                    <Trash2 className="size-4 text-muted" aria-hidden />
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        ) : null}

        <form action={createPaperSolution} className="space-y-4 border-t border-line pt-4">
          <input type="hidden" name="resourceId" value={resource.id} />
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="ps-title" className="field-label mb-1 block">Solution title</label>
              <input id="ps-title" name="title" type="text" required placeholder="Official Marking Scheme 2024" className="field" />
            </div>
            <div>
              <label htmlFor="ps-type" className="field-label mb-1 block">Type</label>
              <select id="ps-type" name="solutionType" defaultValue="marking_scheme" className="field">
                <option value="marking_scheme">Marking scheme</option>
                <option value="worked_pdf">Worked PDF</option>
                <option value="video_walkthrough">Video walkthrough</option>
                <option value="community_notes">Community notes</option>
              </select>
            </div>
            <div>
              <label htmlFor="ps-year" className="field-label mb-1 block">Exam year</label>
              <input id="ps-year" name="examYear" type="number" min={1990} max={2100} defaultValue={resource.academicYear ?? 2024} className="field" />
            </div>
          </div>
          <div>
            <label htmlFor="ps-url" className="field-label mb-1 block">Solution URL</label>
            <input id="ps-url" name="solutionUrl" type="url" required placeholder="https://..." className="field" />
          </div>
          <div>
            <label htmlFor="ps-summary" className="field-label mb-1 block">Summary (optional)</label>
            <input id="ps-summary" name="summary" type="text" className="field" />
          </div>
          <Button type="submit" size="sm">Attach solution</Button>
        </form>
      </section>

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
