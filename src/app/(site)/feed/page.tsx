import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Fragment, type ReactNode } from "react";
import { getFeaturedArticle, listArticles, type PublicArticle } from "@/db/article-queries";
import { getSubjectsWithCounts, listPublicReviews, listResources } from "@/db/queries";
import { listProgrammeSummaries } from "@/db/catalog-queries";
import { getExamData, getFeedRowOrder } from "@/db/site-queries";
import { defaultExamSession } from "@/data/exams";
import { FeedContinueRow } from "@/components/feed/feed-continue-row";
import { FeedCardDeck } from "@/components/feed/feed-card-deck";
import { FeedHero } from "@/components/feed/feed-hero";
import { FeedMobileTabs } from "@/components/feed/feed-mobile-tabs";
import { FeedPromoCard } from "@/components/feed/feed-promo-card";
import { FeedRow } from "@/components/feed/feed-row";
import type { FeedCardItem } from "@/components/feed/feed-types";
import { listFeedPromos } from "@/db/feed-promos";
import { listHeroSlots } from "@/db/hero-slots";
import { parseCoverGalleryJson } from "@/lib/cover-gallery";
import { COURSE_SELECTION_COOKIE, parseCourseId } from "@/lib/course-selection-cookie";
import { matchesSelectedCourse, prioritizeByCourse } from "@/lib/feed-course-order";
import { buildHeroSlides, type HeroAutoSlides } from "@/lib/feed-hero-slots";
import type { FeedRowKey } from "@/lib/feed-rows";
import { mergeAllProgrammes } from "@/lib/feed-programmes";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { pageMetadata } from "@/lib/seo/metadata";
import { subjectCoverFor } from "@/lib/subject-covers";
import { formatDate, readingTime } from "@/lib/utils";

/**
 * The /feed wall: a full-bleed hero over horizontal shelves. Everything comes
 * from the same queries /library, /articles and /subjects read, so this page
 * is presentation only — no new data model, and nothing is feed-exclusive.
 * Reached from the phone dock too, so the shelves stay snap-scrollable rather
 * than desktop-only.
 */

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Feed — everything new, in one wall",
  description:
    "Editor picks, the latest articles, live exam countdown, subjects and every note, paper and video — one Prime Video-style scroll.",
  path: "/feed",
  ogEyebrow: "YOUR FEED",
});

function articleCover(article: PublicArticle, width = 840): string | undefined {
  const covers = parseCoverGalleryJson(
    article.coverGalleryJson,
    article.coverImageUrl,
    article.coverImageCredit,
  );
  return covers[0] ? optimizeImageUrl(covers[0].url, { width }) : undefined;
}

function articleSave(article: PublicArticle) {
  return {
    slug: article.slug,
    title: article.title,
    kind: "article",
    subjectName: article.subject?.name ?? "",
    subjectCode: article.subject?.code ?? "",
    semester: article.subject?.semester ?? 0,
  };
}

function articleCard(article: PublicArticle): FeedCardItem {
  return {
    id: `article-${article.slug}`,
    kind: "article",
    title: article.title,
    href: `/articles/${article.slug}`,
    image: articleCover(article),
    badge: article.subject?.code ?? "ARTICLE",
    meta: `${readingTime(article.content)} min read · ${article.author.name}`,
    description: article.summary,
    save: articleSave(article),
  };
}

export default async function FeedPage() {
  const [
    featured,
    latest,
    subjects,
    resources,
    programmes,
    examData,
    reviewData,
    promos,
    rowOrder,
    cookieStore,
  ] = await Promise.all([
    getFeaturedArticle(),
    listArticles({ sort: "newest", page: 1, pageSize: 12 }),
    getSubjectsWithCounts(),
    listResources({ sort: "newest", page: 1, pageSize: 12 }),
    listProgrammeSummaries(),
    getExamData(),
    listPublicReviews({ pageSize: 1, forHome: true }),
    listFeedPromos(),
    getFeedRowOrder(),
    cookies(),
  ]);

  const selectedCourse = parseCourseId(cookieStore.get(COURSE_SELECTION_COOKIE)?.value);
  const subjectProgrammeBySlug = new Map(subjects.map((subject) => [subject.slug, subject.programme]));

  const courseOrderedSubjects = prioritizeByCourse(subjects, selectedCourse, (subject) =>
    matchesSelectedCourse(subject.programme, selectedCourse),
  );
  const courseOrderedArticles = prioritizeByCourse(latest.items, selectedCourse, (article) =>
    matchesSelectedCourse(
      article.subject ? subjectProgrammeBySlug.get(article.subject.slug) : undefined,
      selectedCourse,
    ),
  );
  const courseOrderedResources = prioritizeByCourse(resources.items, selectedCourse, (resource) =>
    matchesSelectedCourse(resource.subject.programme, selectedCourse),
  );
  const courseOrderedSessions = prioritizeByCourse(examData.sessions, selectedCourse, (s) =>
    matchesSelectedCourse(s.programme, selectedCourse),
  );
  const session = selectedCourse
    ? (courseOrderedSessions.find((s) => matchesSelectedCourse(s.programme, selectedCourse)) ??
      defaultExamSession(examData.sessions))
    : defaultExamSession(examData.sessions);

  // ---- Hero -------------------------------------------------------------
  // Nine admin-managed slots (migration 0033) resolve into slides: auto
  // sources reuse the queries below, custom slots bring their own copy and
  // optional locally hosted video.
  const auto: HeroAutoSlides = {};

  if (featured) {
    auto.featured = {
      id: `featured-${featured.slug}`,
      eyebrow: "Editor's pick",
      title: featured.title,
      dek: featured.summary,
      href: `/articles/${featured.slug}`,
      cta: "Read now",
      image: articleCover(featured, 1600),
      meta: `${readingTime(featured.content)} min read · by ${featured.author.name}`,
      chip: "ARTICLE",
      save: articleSave(featured),
    };
  }

  if (session && session.papers.length > 0) {
    const first = session.papers[0];
    const coverSlug =
      first.subjectSlug ??
      session.papers.find((paper) => paper.subjectSlug)?.subjectSlug;
    auto.exam = {
      id: `exam-${session.id}`,
      eyebrow: "Exam countdown",
      title: `${session.programme} · ${session.label}`,
      dek: `${session.papers.length} papers from ${formatDate(first.date)} — ${first.subject} opens the run at ${first.start}. Date sheet, syllabus and previous papers live on the schedule page.`,
      href: "/exams",
      cta: "Open schedule",
      image: subjectCoverFor(coverSlug),
      meta: `${session.papers.length} papers · times in IST`,
      chip: "EXAM",
    };
  }

  const freshReads = latest.items.filter((article) => article.slug !== featured?.slug);
  const fresh = freshReads[0];
  if (fresh) {
    auto.fresh = {
      id: `fresh-${fresh.slug}`,
      eyebrow: "Just published",
      title: fresh.title,
      dek: fresh.summary,
      href: `/articles/${fresh.slug}`,
      cta: "Read now",
      image: articleCover(fresh, 1600),
      meta: `${readingTime(fresh.content)} min read · by ${fresh.author.name}`,
      chip: "NEW",
      save: articleSave(fresh),
    };
  }

  const spotlight = subjects.find((subject) => subjectCoverFor(subject.slug));
  if (spotlight) {
    auto.subject = {
      id: `subject-${spotlight.slug}`,
      eyebrow: "Subject spotlight",
      title: spotlight.name,
      dek: spotlight.description,
      href: `/subjects/${spotlight.slug}`,
      cta: "Open subject",
      image: subjectCoverFor(spotlight.slug),
      meta: `${spotlight.resourceCount} item${spotlight.resourceCount === 1 ? "" : "s"} · Semester ${spotlight.semester}`,
      chip: `SEM ${spotlight.semester}`,
    };
  }

  const newestResource = resources.items[0];
  if (newestResource) {
    auto.resource = {
      id: `resource-${newestResource.slug}`,
      eyebrow: "Fresh in the library",
      title: newestResource.title,
      dek: `${newestResource.subject.name} · Semester ${newestResource.semester} — notes, papers and videos added to the wall recently.`,
      href: `/library/${newestResource.slug}`,
      cta: "Open in library",
      image: subjectCoverFor(newestResource.subject.slug),
      meta: `${newestResource.kind} · recently added`,
      chip: newestResource.kind.toUpperCase(),
      save: {
        slug: newestResource.slug,
        title: newestResource.title,
        kind: newestResource.kind,
        subjectName: newestResource.subject.name,
        subjectCode: newestResource.subject.code,
        semester: newestResource.semester,
      },
    };
  }

  const allProgrammes = mergeAllProgrammes(programmes);
  const leadProgramme = allProgrammes[0];
  if (leadProgramme) {
    const uniCount = leadProgramme.universities.length || 1;
    auto.programme = {
      id: `programme-${leadProgramme.slug}`,
      eyebrow: "Programme spotlight",
      title: leadProgramme.name,
      dek: `${leadProgramme.subjectCount} subjects and ${leadProgramme.resourceCount} items — every note, paper and video for this programme in one shelf.`,
      href: `/courses/${leadProgramme.slug}`,
      cta: "Browse programme",
      image: leadProgramme.coverImage,
      meta: `${leadProgramme.subjectCount} subjects · ${leadProgramme.resourceCount} items`,
      chip: `${uniCount} UNI`,
    };
  }

  const topReview = reviewData.items[0];
  if (topReview) {
    const body = topReview.body.trim().replace(/\s+/g, " ");
    const headline = (body.split(/[.!?\n]/)[0] || "Student review").trim();
    auto.review = {
      id: `review-${topReview.id}`,
      eyebrow: "Student review",
      title: headline.length > 72 ? `${headline.slice(0, 69)}…` : headline,
      dek: `“${body.length > 170 ? `${body.slice(0, 167)}…` : body}”`,
      href: topReview.resourceSlug ? `/library/${topReview.resourceSlug}` : "/reviews",
      cta: topReview.resourceSlug ? "Open resource" : "Read reviews",
      meta: `${topReview.rating} / 5 · ${topReview.name}`,
      chip: "REVIEW",
    };
  }

  const secondSpotlight = subjects.find(
    (subject) => subject.slug !== spotlight?.slug && subjectCoverFor(subject.slug),
  );
  if (secondSpotlight) {
    auto.subjectNext = {
      id: `subject-${secondSpotlight.slug}`,
      eyebrow: "Also worth a look",
      title: secondSpotlight.name,
      dek: secondSpotlight.description,
      href: `/subjects/${secondSpotlight.slug}`,
      cta: "Open subject",
      image: subjectCoverFor(secondSpotlight.slug),
      meta: `${secondSpotlight.resourceCount} item${secondSpotlight.resourceCount === 1 ? "" : "s"} · Semester ${secondSpotlight.semester}`,
      chip: `SEM ${secondSpotlight.semester}`,
    };
  }

  const slots = await listHeroSlots();
  const slides = buildHeroSlides(slots, auto);

  // ---- Rows -------------------------------------------------------------
  const latestItems = courseOrderedArticles.map(articleCard);

  const subjectItems: FeedCardItem[] = courseOrderedSubjects.slice(0, 12).map((subject) => ({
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

  // Prime's Top 10 rail: the same subject cards, ordered by how much material
  // the shelf actually holds, behind oversized hollow rank numbers.
  const topSubjectItems: FeedCardItem[] = prioritizeByCourse(
    [...subjects].sort((a, b) => b.resourceCount - a.resourceCount),
    selectedCourse,
    (subject) => matchesSelectedCourse(subject.programme, selectedCourse),
  )
    .slice(0, 10)
    .map((subject) => ({
      id: `top-subject-${subject.slug}`,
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

  const examItems: FeedCardItem[] = session
    ? session.papers.map((paper) => ({
        id: `exam-${paper.code}-${paper.date}`,
        kind: "exam" as const,
        title: `${paper.code} — ${paper.subject}`,
        href: paper.subjectHref ?? "/exams",
        badge: "EXAM",
        code: paper.code,
        sortDate: paper.date,
        meta: `${formatDate(paper.date)} · ${paper.start}–${paper.end}`,
      }))
    : [];

  const resourceItems: FeedCardItem[] = courseOrderedResources.map((resource) => ({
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

  const orderedProgrammes = prioritizeByCourse(
    allProgrammes,
    selectedCourse,
    (programme) =>
      matchesSelectedCourse(programme.name, selectedCourse) || programme.slug === selectedCourse,
  );
  const programmeItems: FeedCardItem[] = orderedProgrammes.map((programme) => ({
    id: `programme-${programme.slug}`,
    kind: "programme",
    title: programme.name,
    href: `/courses/${programme.slug}`,
    image: programme.coverImage,
    badge: `${programme.universities.length || 1} uni`,
    code: programme.slug,
    materialCount: programme.resourceCount,
    meta: `${programme.subjectCount} subjects · ${programme.resourceCount} items`,
  }));

  // ---- Shelf order + promos ----------------------------------------------
  // The admin reorders these keys in /admin/feed; this map owns the actual
  // rows, and empty shelves render nothing (the flex gap skips them).
  const promoUnits = promos
    .filter((promo) => promo.enabled)
    .slice(0, 4)
    .map((promo) => (
      <FeedPromoCard
        key={promo.id}
        promo={{
          href: promo.href,
          eyebrow: promo.eyebrow,
          title: promo.title,
          blurb: promo.blurb,
          cta: promo.cta,
          caption: promo.caption ?? undefined,
          image: promo.imageUrl ?? undefined,
        }}
      />
    ));

  const rows: Record<FeedRowKey, ReactNode> = {
    // The phone card deck sits directly under Continue reading, matching the
    // JioHotstar board in `references/Feed/`; the hero billboard above keeps
    // its original look.
    continue: (
      <>
        <FeedContinueRow />
        <FeedCardDeck slides={slides} />
      </>
    ),
    top10: (
      <FeedRow
        label="Top 10 subjects"
        href="/feed/top-subjects"
        items={topSubjectItems}
        variant="ranked"
      />
    ),
    promo: promoUnits.length > 0 ? <>{promoUnits}</> : null,
    latest: <FeedRow label="Latest articles" href="/feed/articles" items={latestItems} />,
    subjects: (
      <FeedRow label="Subjects to start with" href="/feed/subjects" items={subjectItems} />
    ),
    exams:
      examItems.length > 0 && session ? (
        <FeedRow label={`${session.label} schedule`} href="/feed/exams" items={examItems} />
      ) : null,
    library: (
      <FeedRow label="Notes, papers & videos" href="/feed/resources" items={resourceItems} />
    ),
    programmes: (
      <FeedRow
        label="Programmes"
        href="/feed/programmes"
        items={programmeItems}
        variant="portrait"
      />
    ),
  };

  return (
    <div id="feed-page-root" className="min-h-dvh bg-black pb-6 text-paper lg:pb-16">
      <h1 className="sr-only">Your feed — everything new in one place</h1>
      <FeedMobileTabs />
      <FeedHero slides={slides} />
      <div className="mt-4 flex flex-col gap-9 lg:mt-5 lg:gap-14">
        {rowOrder.map((key) => (
          <Fragment key={key}>{rows[key]}</Fragment>
        ))}
      </div>
    </div>
  );
}
