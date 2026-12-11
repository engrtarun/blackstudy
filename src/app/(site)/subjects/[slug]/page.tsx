import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  FileText,
  Layers,
  Video,
} from "lucide-react";
import { getSubjectHubData } from "@/db/catalog-queries";
import { ResourceRow } from "@/components/resource-row";
import { SubjectExamDocuments } from "@/components/subject-exam-documents";
import { examDocuments } from "@/data/exams";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { AuthorBadge } from "@/components/ui/author-badge";
import { EmptyState } from "@/components/ui/section";
import { SourceCitation } from "@/components/ui/source-citation";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { programmeSlug } from "@/lib/courses";
import {
  breadcrumbJsonLd,
  collectionPageJsonLd,
  courseJsonLd,
  jsonLdGraph,
  webPageJsonLd,
} from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { formatDate, plural } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const data = await getSubjectHubData(slug);
  if (!data) return { title: "Subject not found", robots: { index: false, follow: false } };
  const isIndexable = data.subject.indexable && data.subject.indexingStatus === "indexable";

  return pageMetadata({
    title: `${data.subject.name} (${data.subject.code})`,
    description: data.subject.description.slice(0, 200),
    path: `/subjects/${data.subject.slug}`,
    noindex: !isIndexable,
    ogEyebrow: `${data.subject.programme} · SEM ${data.subject.semester}`,
    ogCode: data.subject.code,
    keywords: [
      data.subject.name,
      data.subject.code,
      data.subject.programme,
      `semester ${data.subject.semester}`,
      ...(data.subject.university ? [data.subject.university] : []),
    ],
  });
}

const SOLUTION_TYPE_LABELS: Record<string, string> = {
  marking_scheme: "Marking Scheme",
  worked_pdf: "Worked Solution",
  video_walkthrough: "Video Solution",
  community_notes: "Solved Guide",
};

export default async function SubjectPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const data = await getSubjectHubData(slug);
  if (!data) notFound();

  const {
    subject,
    resources,
    syllabusUnits,
    solvedQuestions,
    solutionsByResource,
    relatedArticles,
    adjacentSubjects,
  } = data;

  const selectedSession =
    typeof sp.session === "string" && sp.session.trim() ? sp.session.trim() : undefined;
  const selectedUnitId =
    typeof sp.unit === "string" && sp.unit.trim() ? sp.unit.trim() : undefined;
  const marksRaw = typeof sp.marks === "string" ? Number(sp.marks) : 0;
  const selectedMarks = Number.isInteger(marksRaw) && marksRaw > 0 ? marksRaw : undefined;

  const sessions = [...new Set(syllabusUnits.map((u) => u.academicYear))].sort((a, b) =>
    b.localeCompare(a),
  );
  const activeSession =
    (selectedSession && sessions.includes(selectedSession) ? selectedSession : sessions[0]) ??
    subject.academicYear ??
    undefined;

  const visibleUnits = activeSession
    ? syllabusUnits.filter((u) => u.academicYear === activeSession)
    : syllabusUnits;
  const selectedUnit = selectedUnitId
    ? syllabusUnits.find((u) => u.id === selectedUnitId) ?? null
    : null;

  const sessionMeta = visibleUnits.find(
    (u) => u.effectiveFrom || u.effectiveUntil || u.changesFromPrevious,
  );

  const filteredResources = selectedUnit
    ? resources.filter(
        (r) =>
          r.syllabusUnitId === selectedUnit.id ||
          (r.chapter && r.chapter.toLowerCase().includes(`unit ${selectedUnit.unitNumber}`)),
      )
    : resources;

  const notesList = filteredResources.filter((r) => r.kind === "note");
  const papersList = filteredResources.filter((r) => r.kind === "paper");
  const videosList = filteredResources.filter((r) => r.kind === "video");
  const booksList = filteredResources.filter((r) => r.kind === "resource");

  // The actual paper and its key live in code so /exams and the subject page
  // read the same PDF. Match on the paper code, not the slug.
  const subjectExamDocuments = examDocuments.filter(
    (item) =>
      item.paperCode === subject.code &&
      (item.kind === "question-paper" || item.kind === "answer-key"),
  );

  const filteredQuestions = solvedQuestions.filter((q) => {
    if (selectedUnit && q.syllabusUnitId !== selectedUnit.id) return false;
    if (selectedMarks && q.marks !== selectedMarks) return false;
    return true;
  });

  const markBuckets = [...new Set(solvedQuestions.map((q) => q.marks))].sort((a, b) => a - b);

  const progSlug = programmeSlug(subject.programme);
  const path = `/subjects/${subject.slug}`;
  const updatedIso = subject.updatedAt || subject.createdAt;

  const jsonLd = jsonLdGraph([
    webPageJsonLd({
      name: `${subject.name} (${subject.code})`,
      description: subject.description,
      path,
      lastModified: updatedIso,
      about: subject.name,
    }),
    courseJsonLd({
      name: `${subject.name} (${subject.code})`,
      description: subject.description,
      path,
      courseCode: subject.code,
      providerName: subject.university ?? subject.programme,
      educationalLevel: `${subject.programme} Semester ${subject.semester}`,
      lastModified: updatedIso,
    }),
    collectionPageJsonLd({
      name: `${subject.name} study material`,
      description: `${subject.programme} ${subject.name}, semester ${subject.semester}. ${plural(resources.length, "published item")}.`,
      path,
      about: subject.name,
      lastModified: updatedIso,
      items: resources.slice(0, 50).map((resource) => ({
        name: resource.title,
        path: `/library/${resource.slug}`,
        description: resource.description,
      })),
    }),
    breadcrumbJsonLd([
      { name: "BlackStudy", path: "/" },
      { name: "Courses", path: "/courses" },
      { name: subject.programme, path: `/courses/${progSlug}` },
      { name: `${subject.name} (${subject.code})`, path },
    ]),
  ]);

  function hubHref(overrides: { session?: string; unit?: string | null; marks?: number | null }) {
    const q = new URLSearchParams();
    const nextSession = overrides.session ?? selectedSession;
    const nextUnit = overrides.unit === undefined ? selectedUnitId : overrides.unit ?? undefined;
    const nextMarks =
      overrides.marks === undefined ? selectedMarks : overrides.marks ?? undefined;
    if (nextSession) q.set("session", nextSession);
    if (nextUnit) q.set("unit", nextUnit);
    if (nextMarks) q.set("marks", String(nextMarks));
    const qs = q.toString();
    return qs ? `${path}?${qs}` : path;
  }

  return (
    <>
      <JsonLd data={jsonLd} />

      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Breadcrumbs
            items={[
              { name: "BlackStudy", href: "/" },
              { name: "Courses", href: "/courses" },
              { name: subject.programme, href: `/courses/${progSlug}` },
              { name: subject.semester >= 10 ? `Class ${subject.semester}` : `Semester ${subject.semester}` },
              { name: `${subject.code} · ${subject.name}` },
            ]}
            className="mb-5"
          />

          <div className="mt-4 flex flex-wrap gap-2">
            <span className="label rounded-full border border-lime/35 bg-lime/10 px-2.5 py-1 text-lime">
              {subject.code}
            </span>
            <span className="rounded-full border border-line px-2.5 py-1 text-sm text-muted">
              {subject.semester >= 10 ? `Class ${subject.semester}` : `Semester ${subject.semester}`}
            </span>
            <span className="rounded-full border border-line px-2.5 py-1 text-sm text-muted">
              {subject.programme}
            </span>
            {activeSession ? (
              <span className="rounded-full border border-line px-2.5 py-1 text-sm text-muted">
                Session {activeSession}
              </span>
            ) : null}
          </div>

          <h1 className="mt-5 max-w-3xl font-serif text-4xl leading-[1.05] tracking-[-0.02em] text-paper md:text-6xl">
            {subject.name}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            {subject.description}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
            {subject.university ? <span>{subject.university}</span> : null}
            {subject.syllabusUrl ? (
              <a
                href={subject.syllabusUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex min-h-8 items-center gap-1.5 text-lime underline underline-offset-4"
              >
                Official syllabus
                <ArrowUpRight className="size-3.5" aria-hidden />
              </a>
            ) : null}
            <span>Updated {updatedIso.slice(0, 10)}</span>
          </div>

          <nav aria-label="Subject sections" className="mt-7 flex flex-wrap gap-2 border-t border-line pt-4">
            {subjectExamDocuments.length > 0 ? (
              <a href="#exam-papers" className="rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-paper/40 hover:text-paper">
                Paper &amp; key ({subjectExamDocuments.length})
              </a>
            ) : null}
            <a href="#syllabus" className="rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-paper/40 hover:text-paper">
              Syllabus ({visibleUnits.length})
            </a>
            <a href="#materials" className="rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-paper/40 hover:text-paper">
              Materials ({filteredResources.length})
            </a>
            {papersList.length > 0 ? (
              <a href="#papers" className="rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-paper/40 hover:text-paper">
                Papers ({papersList.length})
              </a>
            ) : null}
            {solvedQuestions.length > 0 ? (
              <a href="#solved-questions" className="rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-paper/40 hover:text-paper">
                Solved questions ({solvedQuestions.length})
              </a>
            ) : null}
            {relatedArticles.length > 0 ? (
              <a href="#guides" className="rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-paper/40 hover:text-paper">
                Guides ({relatedArticles.length})
              </a>
            ) : null}
          </nav>
        </div>
      </section>

      {/* This year's actual paper and its answer key, inline */}
      {subjectExamDocuments.length > 0 ? (
        <section id="exam-papers" className="border-b border-line px-5 py-10 md:px-10 md:py-14">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow">This year&apos;s paper</p>
                <h2 className="mt-2 font-serif text-2xl text-paper md:text-3xl">
                  Exam paper &amp; answer key
                </h2>
                <p className="mt-2 max-w-xl text-base leading-relaxed text-muted">
                  The question paper for {subject.name} ({subject.code}) and the official model
                  answers. Read both here, or open the full{" "}
                  <Link href="/exams" className="text-lime hover:underline">
                    exam schedule
                  </Link>
                  .
                </p>
              </div>
              <span className="label text-muted">
                {plural(subjectExamDocuments.length, "document")}
              </span>
            </div>
            <div className="mt-6">
              <SubjectExamDocuments documents={subjectExamDocuments} />
            </div>
          </div>
        </section>
      ) : null}

      {/* Syllabus & Session Versioning */}
      {syllabusUnits.length > 0 ? (
        <section id="syllabus" className="border-b border-line px-5 py-10 md:px-10 md:py-12">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Academic syllabus</p>
                <h2 className="mt-2 font-serif text-2xl text-paper md:text-3xl">
                  Unit breakdown{activeSession ? ` · ${activeSession}` : ""}
                </h2>
                {sessionMeta?.effectiveFrom || sessionMeta?.effectiveUntil ? (
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted">
                    <CalendarDays className="size-3.5 text-lime" aria-hidden />
                    Effective {sessionMeta.effectiveFrom ?? "—"} to {sessionMeta.effectiveUntil ?? "Present"}
                  </p>
                ) : null}
              </div>

              {sessions.length > 1 ? (
                <div className="flex flex-wrap gap-1.5">
                  {sessions.map((yr) => (
                    <Link
                      key={yr}
                      href={hubHref({ session: yr, unit: null })}
                      className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                        activeSession === yr
                          ? "border-lime bg-lime text-ink"
                          : "border-line text-muted hover:text-paper"
                      }`}
                    >
                      {yr}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>

            {sessionMeta?.changesFromPrevious ? (
              <div className="rounded-md border border-line bg-forest/35 px-4 py-3 text-sm text-paper/85">
                <span className="label mr-2 text-lime">Session notes:</span>
                {sessionMeta.changesFromPrevious}
              </div>
            ) : null}

            {selectedUnit ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-lime/40 bg-lime/5 px-4 py-2.5 text-sm">
                <span className="text-paper">
                  Filtering materials by <strong className="text-lime">Unit {selectedUnit.unitNumber}: {selectedUnit.title}</strong>
                </span>
                <Link href={hubHref({ unit: null })} className="text-xs font-medium text-lime hover:underline">
                  Show all units
                </Link>
              </div>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
              {visibleUnits.map((unit) => {
                const isSelected = selectedUnitId === unit.id;
                return (
                  <Link
                    key={unit.id}
                    href={hubHref({ unit: isSelected ? null : unit.id })}
                    className={`group flex flex-col rounded-lg border p-5 transition-colors ${
                      isSelected
                        ? "border-lime bg-forest/65"
                        : "border-line bg-forest/30 hover:border-lime/45 hover:bg-card"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs uppercase tracking-wider text-lime">
                        Unit {String(unit.unitNumber).padStart(2, "0")}
                      </span>
                      <span className="text-xs text-muted">
                        {isSelected ? "Active filter" : "Filter materials →"}
                      </span>
                    </div>
                    <h3 className="mt-2 font-serif text-xl text-paper group-hover:text-lime">
                      {unit.title}
                    </h3>
                    {unit.topics.length > 0 ? (
                      <ul className="mt-3 flex flex-wrap gap-1.5">
                        {unit.topics.map((topic) => (
                          <li
                            key={topic}
                            className="rounded border border-line bg-ink/60 px-2 py-0.5 text-xs text-muted"
                          >
                            {topic}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {/* Categorized Study Materials */}
      <section id="materials" className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl space-y-12">
          <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
            <h2 className="font-serif text-2xl text-paper md:text-3xl">Study material</h2>
            <p className="text-sm text-muted">{plural(filteredResources.length, "item")}</p>
          </div>

          {filteredResources.length > 0 ? (
            <div className="space-y-12">
              {[
                { id: "notes", label: "Notes & Syllabus PDFs", icon: FileText, items: notesList },
                { id: "papers", label: "Previous-Year Papers & Solutions", icon: Layers, items: papersList },
                { id: "videos", label: "Video Lectures", icon: Video, items: videosList },
                { id: "books", label: "Books & Official References", icon: BookOpen, items: booksList },
              ]
                .filter((group) => group.items.length > 0)
                .map((group) => {
                  const Icon = group.icon;
                  return (
                    <div key={group.id} id={group.id} className="space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="flex items-center gap-2 font-serif text-xl text-paper">
                          <Icon className="size-4 text-lime" aria-hidden />
                          {group.label}
                        </h3>
                        <span className="label text-muted">{group.items.length}</span>
                      </div>

                      <div className="border-b border-line">
                        {group.items.map((resource, index) => {
                          const mappedSolutions = solutionsByResource[resource.id] ?? [];
                          return (
                            <div key={resource.id}>
                              <ResourceRow resource={resource} index={index} />
                              {mappedSolutions.length > 0 ? (
                                <div className="border-t border-line/60 bg-forest/25 px-4 py-2.5 text-xs">
                                  <span className="label mr-2 text-lime">Solutions:</span>
                                  <span className="inline-flex flex-wrap gap-3">
                                    {mappedSolutions.map((sol) => (
                                      <a
                                        key={sol.id}
                                        href={sol.solutionUrl}
                                        target="_blank"
                                        rel="noopener noreferrer nofollow"
                                        className="inline-flex items-center gap-1 text-paper hover:text-lime hover:underline"
                                      >
                                        <span>
                                          {SOLUTION_TYPE_LABELS[sol.solutionType] ?? sol.solutionType}: {sol.title}
                                        </span>
                                        <ArrowUpRight className="size-3" aria-hidden />
                                      </a>
                                    ))}
                                  </span>
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
            </div>
          ) : (
            <EmptyState
              title={selectedUnit ? "No items mapped to this unit yet" : "Nothing here yet for this subject"}
              description={
                selectedUnit
                  ? "Clear the unit filter to view all materials for this subject, or send a link for this unit."
                  : "Have a link that fits? Send it and a maintainer will check it."
              }
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  {selectedUnit ? (
                    <Link href={hubHref({ unit: null })} className={buttonStyles({ variant: "outline", size: "sm" })}>
                      Show all units
                    </Link>
                  ) : null}
                  <Link href="/contribute" className={buttonStyles({ size: "sm" })}>
                    Share a link
                    <ArrowUpRight className="size-3.5" aria-hidden />
                  </Link>
                </div>
              }
            />
          )}
        </div>
      </section>

      {/* Solved Questions Library (#13) */}
      {solvedQuestions.length > 0 ? (
        <section id="solved-questions" className="border-t border-line px-5 py-10 md:px-10 md:py-14">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Exam prep</p>
                <h2 className="mt-2 font-serif text-2xl text-paper md:text-3xl">
                  Solved questions ({filteredQuestions.length})
                </h2>
              </div>

              {markBuckets.length > 1 ? (
                <div className="flex flex-wrap gap-1.5">
                  <Link
                    href={hubHref({ marks: null })}
                    className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                      !selectedMarks ? "border-lime bg-lime text-ink" : "border-line text-muted hover:text-paper"
                    }`}
                  >
                    All marks
                  </Link>
                  {markBuckets.map((m) => (
                    <Link
                      key={m}
                      href={hubHref({ marks: selectedMarks === m ? null : m })}
                      className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                        selectedMarks === m
                          ? "border-lime bg-lime text-ink"
                          : "border-line text-muted hover:text-paper"
                      }`}
                    >
                      {m} marks
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>

            {filteredQuestions.length > 0 ? (
              <div className="space-y-3">
                {filteredQuestions.map((item) => (
                  <details
                    key={item.id}
                    className="group rounded-lg border border-line bg-forest/30 open:border-lime/45"
                  >
                    <summary className="cursor-pointer list-none p-5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Badge tone="lime">{item.marks} marks</Badge>
                        {item.examYear ? <Badge>{item.examYear}</Badge> : null}
                        <Badge tone="quiet">{item.difficulty}</Badge>
                        {item.verifiedStatus === "verified" ? (
                          <span className="inline-flex items-center gap-1 text-lime">
                            <CheckCircle2 className="size-3.5" aria-hidden />
                            Verified answer
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-3 font-serif text-lg leading-snug text-paper group-hover:text-lime">
                        {item.question}
                      </p>
                    </summary>
                    <div className="border-t border-line px-5 py-4">
                      <div className="whitespace-pre-line text-sm leading-relaxed text-paper/90">
                        {item.answerMarkdown}
                      </div>
                      {item.sourceLabel || item.sourceUrl ? (
                        <p className="mt-3 border-t border-line/70 pt-2.5 text-xs text-muted">
                          Source: {item.sourceLabel ?? "Subject revision"}
                          {item.sourceUrl ? (
                            <>
                              {" · "}
                              <a
                                href={item.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer nofollow"
                                className="text-lime hover:underline"
                              >
                                Reference ↗
                              </a>
                            </>
                          ) : null}
                        </p>
                      ) : null}
                    </div>
                  </details>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-line p-5 text-sm text-muted">
                No solved questions match that filter yet.{" "}
                <Link href={hubHref({ marks: null, unit: null })} className="text-lime hover:underline">
                  Reset filters
                </Link>
              </p>
            )}
          </div>
        </section>
      ) : null}

      {/* Community Study Guides (#11) */}
      {relatedArticles.length > 0 ? (
        <section id="guides" className="border-t border-line px-5 py-10 md:px-10 md:py-14">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="eyebrow">Community study guides</p>
                <h2 className="mt-2 font-serif text-2xl text-paper md:text-3xl">
                  Articles for {subject.name}
                </h2>
              </div>
              <Link
                href={`/articles?subject=${encodeURIComponent(subject.slug)}`}
                className="text-sm text-lime hover:underline"
              >
                View in Articles →
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {relatedArticles.map((article) => (
                <Link
                  key={article.id}
                  href={`/articles/${article.slug}`}
                  className="group flex flex-col justify-between rounded-lg border border-line bg-forest/30 p-5 transition-colors hover:border-lime/50 hover:bg-card"
                >
                  <div>
                    <p className="label inline-flex items-center gap-1.5 text-muted">
                      <span>@{article.authorUsername}</span>
                      <AuthorBadge
                        verified={article.authorVerifiedBadge}
                        yellow={article.authorYellowBadge}
                        size="xs"
                      />
                      <span>· {formatDate(article.publishedAt ?? article.createdAt)}</span>
                    </p>
                    <h3 className="mt-2 font-serif text-xl leading-snug text-paper group-hover:text-lime">
                      {article.title}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm text-muted">{article.summary}</p>
                  </div>
                  <p className="mt-4 text-xs font-medium text-lime">Read guide →</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Citation & Adjacent Subject Navigation (#10, #12, #15) */}
      <section className="border-t border-line px-5 py-10 md:px-10">
        <div className="mx-auto max-w-6xl space-y-8">
          <SourceCitation
            title={subject.name}
            sourcePublisher={subject.university ?? subject.programme}
            sourceInstitution={subject.university}
            academicSession={activeSession ?? subject.academicYear}
            copyrightStatus={subject.syllabusUrl ? "official_link_only" : undefined}
            verificationStatus={subject.syllabusUrl ? "source_verified" : "pending"}
            lastVerifiedAt={updatedIso}
            sourceUrl={subject.syllabusUrl}
          />

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
            {adjacentSubjects.prev ? (
              <Link
                href={`/subjects/${adjacentSubjects.prev.slug}`}
                className="group inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-paper"
              >
                <ArrowLeft className="size-4 text-lime" aria-hidden />
                <span>
                  <span className="label block text-[0.6875rem] text-muted/70">Previous subject</span>
                  <span className="font-serif text-base text-paper group-hover:text-lime">
                    {adjacentSubjects.prev.code} · {adjacentSubjects.prev.name}
                  </span>
                </span>
              </Link>
            ) : (
              <Link href="/subjects" className="text-sm text-muted hover:text-paper">
                ← All subjects
              </Link>
            )}

            {adjacentSubjects.next ? (
              <Link
                href={`/subjects/${adjacentSubjects.next.slug}`}
                className="group inline-flex min-h-11 items-center gap-2 text-right text-sm text-muted hover:text-paper"
              >
                <span>
                  <span className="label block text-[0.6875rem] text-muted/70">Next subject</span>
                  <span className="font-serif text-base text-paper group-hover:text-lime">
                    {adjacentSubjects.next.code} · {adjacentSubjects.next.name}
                  </span>
                </span>
                <ArrowRight className="size-4 text-lime" aria-hidden />
              </Link>
            ) : null}
          </div>
        </div>
      </section>
    </>
  );
}
