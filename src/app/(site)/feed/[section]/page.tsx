import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { cookies } from "next/headers";
import { listArticles, type PublicArticle } from "@/db/article-queries";
import { listProgrammeSummaries } from "@/db/catalog-queries";
import { getSubjectsWithCounts, listResources } from "@/db/queries";
import { getExamData } from "@/db/site-queries";
import { defaultExamSession } from "@/data/exams";
import { FeedSectionBrowser } from "@/components/feed/feed-section-browser";
import type { FeedCardItem } from "@/components/feed/feed-types";
import { parseCoverGalleryJson } from "@/lib/cover-gallery";
import { COURSE_SELECTION_COOKIE, parseCourseId } from "@/lib/course-selection-cookie";
import { matchesSelectedCourse, prioritizeByCourse } from "@/lib/feed-course-order";
import { mergeAllProgrammes } from "@/lib/feed-programmes";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { subjectCoverFor } from "@/lib/subject-covers";
import { cn, formatDate, readingTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

type SectionSlug =
  | "programmes"
  | "articles"
  | "subjects"
  | "top-subjects"
  | "resources"
  | "exams";

const SECTION_META: Record<SectionSlug, { title: string; subtitle: string; portrait?: boolean }> = {
  programmes: {
    title: "Programmes",
    subtitle: "Every degree and board track available in BlackStudy.",
    portrait: true,
  },
  articles: {
    title: "Latest articles",
    subtitle: "Guides, exam walkthroughs, and notes written by contributors.",
  },
  subjects: {
    title: "Subjects",
    subtitle: "Browse every indexed subject across semesters.",
  },
  "top-subjects": {
    title: "Top subjects",
    subtitle: "Ranked by total study material available.",
  },
  resources: {
    title: "Notes, papers & videos",
    subtitle: "All study resources in one OTT browse wall.",
  },
  exams: {
    title: "Exam schedule",
    subtitle: "Upcoming papers, timings, and direct subject links.",
  },
};

function isSectionSlug(value: string): value is SectionSlug {
  return Object.hasOwn(SECTION_META, value);
}

function articleCover(article: PublicArticle): string | undefined {
  const covers = parseCoverGalleryJson(
    article.coverGalleryJson,
    article.coverImageUrl,
    article.coverImageCredit,
  );
  return covers[0] ? optimizeImageUrl(covers[0].url, { width: 840 }) : undefined;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  if (!isSectionSlug(section)) return { title: "Feed section" };
  return {
    title: `${SECTION_META[section].title} · Feed`,
    description: SECTION_META[section].subtitle,
  };
}

export default async function FeedSectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ section }, sp, cookieStore] = await Promise.all([params, searchParams, cookies()]);
  if (!isSectionSlug(section)) notFound();

  const meta = SECTION_META[section];
  const selectedCourse = parseCourseId(cookieStore.get(COURSE_SELECTION_COOKIE)?.value);
  const kindFilter = typeof sp.kind === "string" ? sp.kind.trim().toLowerCase() : "all";
  const semFilter = typeof sp.sem === "string" ? Number(sp.sem) : 0;

  let items: FeedCardItem[] = [];
  let filterLinks: { label: string; href: string; active: boolean }[] = [];
  const showMaterialSort =
    section === "subjects" || section === "top-subjects" || section === "programmes";

  if (section === "programmes") {
    const dbProgrammes = await listProgrammeSummaries();
    const merged = prioritizeByCourse(
      mergeAllProgrammes(dbProgrammes),
      selectedCourse,
      (programme) => matchesSelectedCourse(programme.name, selectedCourse) || programme.slug === selectedCourse,
    );
    items = merged.map((programme) => ({
      id: `programme-${programme.slug}`,
      kind: "programme",
      title: programme.name,
      href: `/courses/${programme.slug}`,
      image: programme.coverImage,
      badge: `${programme.universities.length || 1} ${programme.universities.length === 1 ? "UNI" : "UNIS"}`,
      meta: `${programme.subjectCount} subjects · ${programme.resourceCount} items`,
      code: programme.slug,
      materialCount: programme.resourceCount,
    }));
  } else if (section === "articles") {
    const [data, allSubjects] = await Promise.all([
      listArticles({ sort: "newest", page: 1, pageSize: 48 }),
      selectedCourse ? getSubjectsWithCounts() : Promise.resolve([]),
    ]);
    const programmeBySlug = new Map(allSubjects.map((s) => [s.slug, s.programme]));
    const orderedArticles = prioritizeByCourse(data.items, selectedCourse, (article) =>
      matchesSelectedCourse(
        article.subject ? programmeBySlug.get(article.subject.slug) : undefined,
        selectedCourse,
      ),
    );
    items = orderedArticles.map((article) => ({
      id: `article-${article.slug}`,
      kind: "article",
      title: article.title,
      href: `/articles/${article.slug}`,
      image: articleCover(article),
      badge: article.subject?.code ?? "ARTICLE",
      code: article.subject?.code,
      sortDate: article.publishedAt ?? article.createdAt,
      meta: `${readingTime(article.content)} min read · ${article.author.name}`,
      description: article.summary,
      save: {
        slug: article.slug,
        title: article.title,
        kind: "article",
        subjectName: article.subject?.name ?? "",
        subjectCode: article.subject?.code ?? "",
        semester: article.subject?.semester ?? 0,
      },
    }));
  } else if (section === "subjects" || section === "top-subjects") {
    const allSubjects = await getSubjectsWithCounts();
    const sems = Array.from(new Set(allSubjects.map((s) => s.semester))).sort((a, b) => a - b);
    filterLinks = [
      { label: "All", href: `/feed/${section}`, active: !semFilter },
      ...sems.map((sem) => ({
        label: `Sem ${sem}`,
        href: `/feed/${section}?sem=${sem}`,
        active: semFilter === sem,
      })),
    ];

    const filtered = semFilter
      ? allSubjects.filter((s) => s.semester === semFilter)
      : allSubjects;
    const baseOrdered =
      section === "top-subjects"
        ? [...filtered].sort((a, b) => b.resourceCount - a.resourceCount)
        : filtered;
    const ordered = prioritizeByCourse(baseOrdered, selectedCourse, (subject) =>
      matchesSelectedCourse(subject.programme, selectedCourse),
    );

    items = ordered.map((subject) => ({
      id: `subject-${subject.slug}`,
      kind: "subject",
      title: subject.name,
      href: `/subjects/${subject.slug}`,
      image: subjectCoverFor(subject.slug),
      badge: `SEM ${subject.semester}`,
      code: subject.code,
      materialCount: subject.resourceCount,
      meta: `${subject.code} · ${subject.resourceCount} item${subject.resourceCount === 1 ? "" : "s"}`,
      description: subject.description,
    }));
  } else if (section === "resources") {
    const validKind =
      kindFilter === "note" ||
      kindFilter === "paper" ||
      kindFilter === "video" ||
      kindFilter === "resource"
        ? kindFilter
        : undefined;

    filterLinks = [
      { label: "All", href: "/feed/resources", active: !validKind },
      { label: "Notes", href: "/feed/resources?kind=note", active: validKind === "note" },
      { label: "Papers", href: "/feed/resources?kind=paper", active: validKind === "paper" },
      { label: "Videos", href: "/feed/resources?kind=video", active: validKind === "video" },
      { label: "Books", href: "/feed/resources?kind=resource", active: validKind === "resource" },
    ];

    const data = await listResources({
      kind: validKind,
      sort: "newest",
      page: 1,
      pageSize: 60,
    });
    const orderedResources = prioritizeByCourse(data.items, selectedCourse, (resource) =>
      matchesSelectedCourse(resource.subject.programme, selectedCourse),
    );
    items = orderedResources.map((resource) => ({
      id: `resource-${resource.slug}`,
      kind: "resource",
      resourceKind: resource.kind,
      title: resource.title,
      href: `/library/${resource.slug}`,
      image: resource.youtubeId
        ? `https://i.ytimg.com/vi/${resource.youtubeId}/hqdefault.jpg`
        : subjectCoverFor(resource.subject.slug),
      badge: resource.kind.toUpperCase(),
      code: resource.subject.code,
      sortDate: resource.createdAt,
      meta: `${resource.subject.name} · Sem ${resource.semester}`,
      description: resource.description,
      save: {
        slug: resource.slug,
        title: resource.title,
        kind: resource.kind,
        subjectName: resource.subject.name,
        subjectCode: resource.subject.code,
        semester: resource.semester,
      },
    }));
  } else if (section === "exams") {
    const examData = await getExamData();
    const session = defaultExamSession(examData.sessions);
    items = session
      ? session.papers.map((paper) => ({
          id: `exam-${paper.code}-${paper.date}`,
          kind: "exam",
          title: `${paper.code} — ${paper.subject}`,
          href: paper.subjectHref ?? "/exams",
          badge: "EXAM",
          code: paper.code,
          sortDate: paper.date,
          meta: `${formatDate(paper.date)} · ${paper.start}–${paper.end}`,
        }))
      : [];
  }

  return (
    <div className="min-h-dvh bg-black px-4 pb-16 pt-6 text-paper sm:px-6 md:px-10 lg:pt-8">
      <div className="mx-auto max-w-[1440px]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div className="space-y-2">
            <Link
              href="/feed"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-white/60 transition-colors hover:text-white"
            >
              <ArrowLeft className="size-3.5" aria-hidden />
              Back to Feed
            </Link>
            <div className="flex flex-wrap items-baseline gap-3">
              <h1 className="font-sans text-2xl font-bold tracking-[-0.02em] text-white sm:text-4xl">
                {meta.title}
              </h1>
              <span className="font-mono text-xs text-white/45 tabular-nums">
                {items.length}
              </span>
            </div>
            <p className="text-sm text-white/55">{meta.subtitle}</p>
          </div>

          {filterLinks.length > 0 ? (
            <nav aria-label="Filter section" className="flex flex-wrap items-center gap-1.5">
              {filterLinks.map((chip) => (
                <Link
                  key={chip.href}
                  href={chip.href}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                    chip.active
                      ? "bg-white text-black"
                      : "bg-white/10 text-white/75 hover:bg-white/20 hover:text-white",
                  )}
                >
                  {chip.label}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>

        <FeedSectionBrowser
          items={items}
          portrait={meta.portrait}
          showMaterialSort={showMaterialSort}
          emptyLabel="Nothing in this section yet."
        />
      </div>
    </div>
  );
}
