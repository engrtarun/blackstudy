import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2, Trash2 } from "lucide-react";
import { getSubjectForAdmin } from "@/db/admin-queries";
import { getSubjectHubData } from "@/db/catalog-queries";
import { getAdminSession } from "@/lib/security";
import { deleteSubject, updateSubject } from "@/lib/actions/admin-subjects";
import {
  createSolvedQuestion,
  createSyllabusUnit,
  deleteSolvedQuestion,
  deleteSyllabusUnit,
} from "@/lib/actions/admin-academic";
import { evaluateSubjectReadiness } from "@/lib/subject-readiness";
import { Badge } from "@/components/ui/badge";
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

  const hubData = await getSubjectHubData(subject.slug);
  const units = hubData?.syllabusUnits ?? [];
  const questions = hubData?.solvedQuestions ?? [];
  const verifiedCount = (hubData?.resources ?? []).filter(
    (r) =>
      r.verificationStatus === "source_verified" ||
      r.verificationStatus === "academically_verified",
  ).length;
  const readiness = evaluateSubjectReadiness({
    subject,
    publishedResourceCount: hubData?.resources.length ?? 0,
    verifiedResourceCount: verifiedCount,
    syllabusUnitCount: units.length,
  });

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

        <div className="rounded-lg border border-line bg-forest/35 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="field-label">Smart Indexability Control (#4)</p>
              <p className="mt-1 text-xs text-muted">
                Automatic readiness: <strong className="text-paper">{readiness.score}/{readiness.maxScore}</strong> checks passed · recommended:{" "}
                <span className="font-mono text-lime">{readiness.recommendedStatus}</span>
              </p>
            </div>
            <Badge tone={readiness.eligibleForIndex ? "lime" : "neutral"}>
              {readiness.eligibleForIndex ? "Ready to index" : "Thin / review needed"}
            </Badge>
          </div>
          <ul className="grid gap-1.5 text-xs sm:grid-cols-2">
            {readiness.checks.map((chk) => (
              <li key={chk.key} className="flex items-start gap-2 text-muted">
                <span className={chk.passed ? "text-lime" : "text-[#e6b36a]"}>
                  {chk.passed ? "✓" : "!"}
                </span>
                <span>
                  <span className="text-paper/90">{chk.label}</span> — {chk.detail}
                </span>
              </li>
            ))}
          </ul>
          <div className="pt-2">
            <label htmlFor="subject-indexing-status" className="field-label mb-1.5 block">
              Search indexing status
            </label>
            <select
              id="subject-indexing-status"
              name="indexingStatus"
              defaultValue={subject.indexingStatus}
              className="field"
            >
              <option value="indexable">Indexable — include in sitemap &amp; search results</option>
              <option value="noindex">Noindex — live for students, excluded from search</option>
              <option value="temporarily_unavailable">Temporarily unavailable — hold from index while updating</option>
              <option value="not_eligible">Not eligible — too thin / missing verified context</option>
            </select>
          </div>
        </div>

        <label className="hidden">
          <input
            type="checkbox"
            name="indexable"
            defaultChecked={subject.indexingStatus === "indexable"}
            readOnly
          />
        </label>

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <Button type="submit">Save changes</Button>
          <Link href="/admin/subjects" className={buttonStyles({ variant: "ghost" })}>
            Back to subjects
          </Link>
        </div>
      </form>

      {/* Syllabus Units & Session Versioning (#7, #8) */}
      <section className="rounded-lg border border-line bg-forest/30 p-5 space-y-6">
        <div>
          <p className="label text-muted/60">Syllabus Mapping &amp; Sessions</p>
          <h2 className="mt-1 font-serif text-2xl text-paper">Syllabus units ({units.length})</h2>
          <p className="mt-1 text-sm text-muted">
            Add unit numbers, topics, effective dates, and syllabus diff notes vs the previous academic session.
          </p>
        </div>

        {units.length > 0 ? (
          <ul className="divide-y divide-line rounded border border-line bg-ink/40">
            {units.map((u) => (
              <li key={u.id} className="flex flex-wrap items-start justify-between gap-4 p-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge tone="lime">Unit {u.unitNumber}</Badge>
                    <Badge>{u.academicYear}</Badge>
                    {u.effectiveFrom || u.effectiveUntil ? (
                      <span className="text-muted">
                        {u.effectiveFrom ?? "—"} → {u.effectiveUntil ?? "Present"}
                      </span>
                    ) : null}
                  </div>
                  <p className="font-serif text-lg text-paper">{u.title}</p>
                  {u.topics.length > 0 ? (
                    <p className="text-xs text-muted">{u.topics.join(" · ")}</p>
                  ) : null}
                  {u.changesFromPrevious ? (
                    <p className="text-xs text-lime/90">Changes: {u.changesFromPrevious}</p>
                  ) : null}
                </div>
                <form action={deleteSyllabusUnit}>
                  <input type="hidden" name="subjectId" value={subject.id} />
                  <input type="hidden" name="unitId" value={u.id} />
                  <Button type="submit" variant="ghost" size="sm" aria-label={`Delete Unit ${u.unitNumber}`}>
                    <Trash2 className="size-4 text-muted" aria-hidden />
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        ) : null}

        <form action={createSyllabusUnit} className="space-y-4 border-t border-line pt-5">
          <input type="hidden" name="subjectId" value={subject.id} />
          <p className="field-label">Add or update syllabus unit</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="unit-year" className="field-label mb-1 block">Academic session</label>
              <input id="unit-year" name="academicYear" type="text" required defaultValue={subject.academicYear ?? "2026-27"} className="field" />
            </div>
            <div>
              <label htmlFor="unit-number" className="field-label mb-1 block">Unit number</label>
              <input id="unit-number" name="unitNumber" type="number" min={1} max={30} required defaultValue={units.length + 1} className="field" />
            </div>
            <div>
              <label htmlFor="unit-title" className="field-label mb-1 block">Unit title</label>
              <input id="unit-title" name="title" type="text" required placeholder="Normalisation and Schema Design" className="field" />
            </div>
          </div>
          <div>
            <label htmlFor="unit-topics" className="field-label mb-1 block">Topics (comma separated)</label>
            <input id="unit-topics" name="topics" type="text" placeholder="1NF, 2NF, 3NF, BCNF, Functional dependencies" className="field" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="unit-from" className="field-label mb-1 block">Effective from</label>
              <input id="unit-from" name="effectiveFrom" type="date" className="field" />
            </div>
            <div>
              <label htmlFor="unit-until" className="field-label mb-1 block">Effective until</label>
              <input id="unit-until" name="effectiveUntil" type="date" className="field" />
            </div>
            <div>
              <label htmlFor="unit-source" className="field-label mb-1 block">Official source URL</label>
              <input id="unit-source" name="sourceUrl" type="url" defaultValue={subject.syllabusUrl ?? ""} className="field" />
            </div>
          </div>
          <div>
            <label htmlFor="unit-diff" className="field-label mb-1 block">Changes from previous session</label>
            <input id="unit-diff" name="changesFromPrevious" type="text" placeholder="Added window-function coverage..." className="field" />
          </div>
          <label className="flex items-center gap-2 text-xs text-muted">
            <input type="checkbox" name="isActive" defaultChecked className="size-4 accent-lime" />
            Active current syllabus version
          </label>
          <Button type="submit" size="sm">Save unit</Button>
        </form>
      </section>

      {/* Solved Questions Library (#13) */}
      <section className="rounded-lg border border-line bg-forest/30 p-5 space-y-6">
        <div>
          <p className="label text-muted/60">Exam Prep</p>
          <h2 className="mt-1 font-serif text-2xl text-paper">Solved questions ({questions.length})</h2>
        </div>

        {questions.length > 0 ? (
          <ul className="divide-y divide-line rounded border border-line bg-ink/40">
            {questions.map((q) => (
              <li key={q.id} className="flex items-start justify-between gap-4 p-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap gap-2 text-xs">
                    <Badge tone="lime">{q.marks} marks</Badge>
                    {q.examYear ? <Badge>{q.examYear}</Badge> : null}
                    <Badge tone="quiet">{q.verifiedStatus}</Badge>
                  </div>
                  <p className="font-serif text-base text-paper">{q.question}</p>
                </div>
                <form action={deleteSolvedQuestion}>
                  <input type="hidden" name="subjectId" value={subject.id} />
                  <input type="hidden" name="questionId" value={q.id} />
                  <Button type="submit" variant="ghost" size="sm" aria-label="Delete solved question">
                    <Trash2 className="size-4 text-muted" aria-hidden />
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        ) : null}

        <form action={createSolvedQuestion} className="space-y-4 border-t border-line pt-5">
          <input type="hidden" name="subjectId" value={subject.id} />
          <p className="field-label">Add solved question</p>
          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label htmlFor="sq-marks" className="field-label mb-1 block">Marks</label>
              <input id="sq-marks" name="marks" type="number" min={1} max={100} defaultValue={10} required className="field" />
            </div>
            <div>
              <label htmlFor="sq-year" className="field-label mb-1 block">Exam year</label>
              <input id="sq-year" name="examYear" type="number" min={1990} max={2100} defaultValue={2025} className="field" />
            </div>
            <div>
              <label htmlFor="sq-diff" className="field-label mb-1 block">Difficulty</label>
              <select id="sq-diff" name="difficulty" defaultValue="medium" className="field">
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div>
              <label htmlFor="sq-unit" className="field-label mb-1 block">Syllabus unit</label>
              <select id="sq-unit" name="syllabusUnitId" defaultValue="" className="field">
                <option value="">General</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>Unit {u.unitNumber}: {u.title}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="sq-question" className="field-label mb-1 block">Question</label>
            <textarea id="sq-question" name="question" rows={2} required className="field resize-y" />
          </div>
          <div>
            <label htmlFor="sq-answer" className="field-label mb-1 block">Worked answer (Markdown)</label>
            <textarea id="sq-answer" name="answerMarkdown" rows={4} required className="field resize-y" />
          </div>
          <Button type="submit" size="sm">Add solved question</Button>
        </form>
      </section>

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
