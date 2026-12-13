import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Star } from "lucide-react";
import { getSubjectsWithCounts, listHomeReviewPool } from "@/db/queries";
import { listProgrammeSummaries } from "@/db/catalog-queries";
import { getExamData, getSiteSettings } from "@/db/site-queries";
import { buildAvailableCourses, courseIdFromProgrammeSlug, programmeSlug } from "@/lib/courses";
import { ExamBanner } from "@/components/exam-schedule";
import { SearchPill } from "@/components/search-pill";
import { SiteUsers } from "@/components/site-users";
import { HomeReviews } from "@/components/home-reviews";
import type { ReviewEntry } from "@/components/review-rotator";
import { CourseHeading } from "@/components/course-heading";
import { CourseSubjectCards, type HomeSubjectCard } from "@/components/course-subject-cards";
import { FounderQuoteSection } from "@/components/founder-quote-section";
import { GalaxyProjectsSection } from "@/components/galaxy-projects-section";
import { PartnerQuotesSection } from "@/components/partner-quotes-section";
import { Eyebrow, SectionHeading } from "@/components/ui/section";
import { Reveal } from "@/components/reveal";
import { buttonStyles } from "@/components/ui/button";
import { defaultExamSession, paperPhase } from "@/data/exams";
import {
  biology,
  chemistry,
  computerScience,
  english,
  fineArts,
  maths,
  physics,
} from "@/data/cbse-class-12";
import { siteUserStats } from "@/lib/site-users";
import { starterReviews } from "@/data/starter-reviews";
import { JsonLd } from "@/components/seo/json-ld";
import { collectionPageJsonLd, faqPageJsonLd, jsonLdGraph } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { formatDate } from "@/lib/utils";
import { subjectCovers } from "@/lib/subject-covers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Free notes, papers and videos for every course",
  description:
    "Notes, previous-year papers, video lectures and books across BCA, CBSE Class 10 & 12, and university programmes. Checked by maintainers. Free, no login.",
  path: "/",
  ogEyebrow: "ALL COURSES · OPEN LIBRARY",
});

const homeFaqs = [
  {
    question: "Is BlackStudy free to use?",
    answer:
      "Yes. Notes, previous-year papers, video lectures and books are free to read, and reading needs no account. Vedixa AI study tools are the only paid extra, and they are optional.",
  },
  {
    question: "Where does the study material come from?",
    answer:
      "Every item links to an official, open or creator-published source, or to notes written by a contributor. Library pages show the publisher, author and licence when they are known, plus the verification state so you can judge the source yourself.",
  },
  {
    question: "Can I download papers and notes?",
    answer:
      "Only where the source allows it. A download button appears when BlackStudy has a file or text copy, otherwise the page links to the original source. Nothing is uploaded without the rights holder's permission.",
  },
  {
    question: "Do I need an account?",
    answer:
      "No for reading. An account is only needed for bookmarks across devices, reviews, writing articles and posting in discussions.",
  },
  {
    question: "Which courses are covered?",
    answer:
      "BCA, CBSE Class 10 and Class 12, and the university programmes listed on the courses page. Subjects are added as maintainers verify the links, so the catalogue grows over time.",
  },
  {
    question: "How do I contribute or report a broken link?",
    answer:
      "Use the contribute page and send the link with one line about why it helped. No account or upload is needed. A maintainer checks every submission, and broken links can be reported from the same page.",
  },
];

function subjectInitials(name: string) {
  return name
    .split(/\s+/)
    .filter((word) => !/^(of|and|using|in)$/i.test(word))
    .slice(0, 2)
    .map((word) => word[0])
    .join("");
}

export default async function HomePage() {
  const [subjects, programmes, homeReviews, examData, settings] = await Promise.all([
    getSubjectsWithCounts(),
    listProgrammeSummaries(),
    listHomeReviewPool(),
    getExamData(),
    getSiteSettings(),
  ]);
  const availableCourses = buildAvailableCourses(programmes);

  // Real reviews first (verified rank highest), starter copy fills gaps.
  // Course ordering happens on the client, where the saved course is readable.
  const reviewMap = new Map<string, ReviewEntry>();
  for (const review of homeReviews) {
    reviewMap.set(review.id, {
      id: review.id,
      name: review.name,
      rating: review.rating,
      course: review.course,
      body: review.body,
      resourceSlug: review.resourceSlug,
      resourceTitle: review.resourceTitle,
      date: formatDate(review.createdAt),
      avatarUrl: review.resolvedAvatarUrl,
      avatarUrlSecondary: review.resolvedAvatarUrlSecondary,
      verified: review.authorVerified,
      yellow: review.authorYellow,
      authorUsername: review.authorUsername,
    });
  }
  for (const review of starterReviews) {
    if (!reviewMap.has(review.id)) reviewMap.set(review.id, review);
  }
  const reviewItems = [...reviewMap.values()];

  const session = defaultExamSession(examData.sessions);
  const examSlugs = session?.papers.map((p) => p.subjectSlug).filter(Boolean) ?? [];
  // An explicit card list in Site settings wins; otherwise the exam-session
  // subjects, in the order the papers come.
  const cardSubjects =
    settings.subjectCards.length > 0
      ? settings.subjectCards
          .map((slug) => subjects.find((s) => s.slug === slug))
          .filter((s): s is (typeof subjects)[number] => s !== undefined)
      : subjects
          .filter((s) => s.semester === 3 && examSlugs.includes(s.slug))
          .sort((a, b) => examSlugs.indexOf(a.slug) - examSlugs.indexOf(b.slug));

  // Populate card sets dynamically for every live D1 programme alongside
  // curated CBSE Class 12 and Class 10 boards.
  const bcaFallback = subjects
    .filter((s) => programmeSlug(s.programme) === "bca")
    .slice(0, 5);
  const bcaSet = cardSubjects.length > 0 ? cardSubjects : bcaFallback;
  const toSubjectCard = (subject: (typeof subjects)[number]): HomeSubjectCard => {
    const paper = session?.papers.find((p) => p.subjectSlug === subject.slug);
    // eslint-disable-next-line react-hooks/purity
    const phase = paper ? paperPhase(paper, Date.now()) : "upcoming";
    return {
      id: subject.id,
      href: `/subjects/${subject.slug}`,
      label: subject.code,
      name: subject.name,
      description: subject.description,
      footer: `${subject.resourceCount} item${subject.resourceCount !== 1 ? "s" : ""}`,
      initials: subjectInitials(subject.name),
      cover: subjectCovers[subject.slug],
      badge:
        phase === "done"
          ? { tone: "neutral" as const, text: "Finished" }
          : phase === "live"
            ? { tone: "lime" as const, text: "Now" }
            : undefined,
    };
  };

  const cardsByCourse: Record<string, HomeSubjectCard[]> = {
    bca: bcaSet.map(toSubjectCard),
    "cbse-12": [
      {
        id: "cbse-class-12-maths",
        href: "/cbse/class-12/maths",
        label: `${maths.code} · ${maths.name}`,
        name: maths.name,
        description: maths.description,
        footer: `CBSE ${maths.classLabel} · ${maths.session}`,
        initials: subjectInitials(maths.name),
        cover: maths.cover,
      },
      {
        id: "cbse-class-12-biology",
        href: "/cbse/class-12/biology",
        label: `${biology.code} · ${biology.name}`,
        name: biology.name,
        description: biology.description,
        footer: `CBSE ${biology.classLabel} · ${biology.session}`,
        initials: subjectInitials(biology.name),
        cover: biology.cover,
      },
      {
        id: "cbse-class-12-chemistry",
        href: "/cbse/class-12/chemistry",
        label: `${chemistry.code} · ${chemistry.name}`,
        name: chemistry.name,
        description: chemistry.description,
        footer: `CBSE ${chemistry.classLabel} · ${chemistry.session}`,
        initials: subjectInitials(chemistry.name),
        cover: chemistry.cover,
      },
      {
        id: "cbse-class-12-physics",
        href: "/cbse/class-12/physics",
        label: `${physics.code} · ${physics.name}`,
        name: physics.name,
        description: physics.description,
        footer: `CBSE ${physics.classLabel} · ${physics.session}`,
        initials: subjectInitials(physics.name),
        cover: physics.cover,
      },
      {
        id: "cbse-class-12-fine-arts",
        href: "/cbse/class-12/fine-arts",
        label: `${fineArts.code} · ${fineArts.name}`,
        name: fineArts.name,
        description: fineArts.description,
        footer: `CBSE ${fineArts.classLabel} · ${fineArts.session}`,
        initials: subjectInitials(fineArts.name),
        cover: fineArts.cover,
      },
      {
        id: "cbse-class-12-computer-science",
        href: "/cbse/class-12/computer-science",
        label: `${computerScience.code} · ${computerScience.name}`,
        name: computerScience.name,
        description: computerScience.description,
        footer: `CBSE ${computerScience.classLabel} · ${computerScience.session}`,
        initials: subjectInitials(computerScience.name),
        cover: computerScience.cover,
      },
      {
        id: "cbse-class-12-english",
        href: "/cbse/class-12/english",
        label: `${english.code} · ${english.name}`,
        name: english.name,
        description: english.description,
        footer: `CBSE ${english.classLabel} · ${english.session}`,
        initials: subjectInitials(english.name),
        cover: english.cover,
      },
    ],
    "cbse-10": [
      {
        id: "cbse-class-10-maths",
        href: "/cbse/class-10/maths",
        label: "041 · Mathematics",
        name: "Mathematics",
        description:
          "What: the full CBSE syllabus. How: a formula sheet, 20 questions a day and a weekly timed paper. Why: a strong board score and the base for higher maths.",
        footer: "Class 10 CBSE · 3 resources",
        initials: subjectInitials("Mathematics"),
        cover: subjectCovers["class-10-cbse-maths"],
      },
      {
        id: "cbse-class-10-hindi",
        href: "/cbse/class-10/hindi",
        label: "052 · Hindi",
        name: "Hindi",
        description:
          "What: prose, poetry, grammar and composition. How: summaries, word lists, timed unseen-passage practice. Why: language confidence and board marks.",
        footer: "Class 10 CBSE · 3 resources",
        initials: subjectInitials("Hindi"),
        cover: subjectCovers["class-10-cbse-hindi"],
      },
      {
        id: "cbse-class-10-english",
        href: "/cbse/class-10/english",
        label: "184 · English",
        name: "English",
        description:
          "What: reading comprehension, grammar, writing tasks and literature. How: read one passage daily, keep an error log, write one answer a day. Why: clear communication and strong board marks.",
        footer: "Class 10 CBSE · 3 resources",
        initials: subjectInitials("English"),
        cover: subjectCovers["class-10-cbse-english"],
      },
    ],
  };

  for (const programme of programmes) {
    const cid = courseIdFromProgrammeSlug(programme.slug);
    if (cid === "bca" || cid === "cbse-12" || cid === "cbse-10") continue;
    const matched = subjects
      .filter((s) => programmeSlug(s.programme) === programme.slug)
      .slice(0, 5);
    if (matched.length > 0) {
      cardsByCourse[cid] = matched.map(toSubjectCard);
    }
  }

  const { value: siteUsers } = siteUserStats(
    undefined,
    settings.counterTarget,
    settings.counterStart,
    settings.counterEnd,
    settings.counterBase,
    settings.counterBaseAt,
  );

  const homeJsonLd = jsonLdGraph([
    collectionPageJsonLd({
      name: "BlackStudy study library",
      description:
        "Free notes, previous-year papers, videos and books for BCA, CBSE Class 12 and other programmes.",
      path: "/",
      about: "Academic study material",
      items: [
        ...programmes.map((prog) => ({
          name: `${prog.name} subjects`,
          path: `/courses/${prog.slug}`,
          description: `${prog.subjectCount} subjects`,
        })),
        {
          name: "Class 12 CBSE",
          path: "/courses/class-12-cbse",
          description: "Seven subject pages with official sources",
        },
        {
          name: "Class 10 CBSE",
          path: "/courses/class-10-cbse",
          description: "Mathematics, Hindi Course A and English with official sources",
        },
        { name: "All courses", path: "/courses" },
        { name: "Library", path: "/library" },
        { name: "Exam dates", path: "/exams" },
      ],
    }),
    faqPageJsonLd(homeFaqs),
  ]);

  return (
    <>
      <JsonLd data={homeJsonLd} />
      {session ? <ExamBanner sessions={examData.sessions} /> : null}

      {/* Hero: search first, then the headline with the course slot, then one
          line of detail — one centred column, because the old split pushed
          the headline around on phones. */}
      <section className="relative overflow-x-clip border-b border-line px-5 py-12 md:px-10 lg:py-16">
        <div aria-hidden className="dot-grid pointer-events-none absolute inset-0 opacity-30" />
        <div className="relative z-20 mx-auto max-w-6xl">
          <div className="@container">
            <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
              {/* id feeds the topbar's sticky compact search once this box
                  scrolls out of view. */}
              <div id="hero-search" className="rise relative z-30 w-full max-w-xl">
                <SearchPill />
              </div>
              <p className="rise mt-3 text-sm text-muted">
                Search creators, articles, subjects or papers. No login needed.
              </p>

              <CourseHeading className="rise-late mt-9" availableCourses={availableCourses} />

              <p className="rise-later mt-5 max-w-xl text-base leading-relaxed text-muted">
                Notes, previous-year papers, video lectures and books across BCA, CBSE Class 10 &amp; 12,
                and university programmes. Free, and no login.
              </p>
            </div>
          </div>

          {/* The campaign count stays full width below the column. */}
          <SiteUsers
            value={siteUsers}
            target={settings.counterTarget}
            start={settings.counterStart}
            end={settings.counterEnd}
            base={settings.counterBase}
            baseAt={settings.counterBaseAt}
          />
        </div>
      </section>

      {/* Subject cards: the five semester-3 exam subjects */}
      <section className="px-5 py-12 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Reveal>
            <SectionHeading
              title="Start with your exam subject"
              description="Open a subject to get its notes, papers, videos and books on one page."
            />
          </Reveal>

          <CourseSubjectCards cardsByCourse={cardsByCourse} />
        </div>
      </section>

      <PartnerQuotesSection />

      <section className="border-t border-line px-5 pt-12 pb-6 md:px-10 md:pt-14 md:pb-8">
        <div className="mx-auto max-w-6xl">
          <Reveal>
            <SectionHeading
              eyebrow="Student reviews"
              title="What students say"
              description="Recent reviews from verified and fellow students. Sign in only when you post a review."
              action={
                <Link href="/reviews" className="label inline-flex items-center gap-2 text-muted hover:text-lime">
                  Read all reviews
                  <ArrowUpRight className="size-3.5" aria-hidden />
                </Link>
              }
            />
          </Reveal>

          {/* Ten from the saved course first, then the latest twenty from the
              rest. One quote at a time; reduced motion gets a short list. */}
          {reviewItems.length > 0 ? <HomeReviews items={reviewItems} /> : null}

          {reviewItems.length === 0 ? (
            <div className="mt-8 flex items-center gap-3 border-t border-line pt-6 text-base text-muted">
              <Star className="size-4" aria-hidden />
              No reviews yet. Tell us what helped you.
            </div>
          ) : null}
        </div>
      </section>

      <GalaxyProjectsSection />

      <section className="border-t border-line px-5 py-12 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Reveal>
            <SectionHeading
              eyebrow="FAQ"
              title="Questions students ask"
              description="Short answers about access, sources and downloads."
            />
          </Reveal>
          <div className="mt-8 divide-y divide-line border-y border-line">
            {homeFaqs.map((item) => (
              <details key={item.question} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left font-serif text-xl leading-snug text-paper marker:hidden">
                  {item.question}
                  <span
                    aria-hidden
                    className="shrink-0 font-mono text-lg text-lime transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-3xl text-base leading-relaxed text-muted">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 py-12 md:px-10 md:py-14">
        <div className="dot-grid mx-auto max-w-6xl rounded-lg border border-line bg-forest/50 p-6 md:p-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-xl">
              <Eyebrow>Share your study material</Eyebrow>
              <h2 className="mt-4 font-serif text-3xl leading-tight tracking-[-0.015em] text-paper md:text-4xl">
                Found a link that helped you?
              </h2>
              <p className="mt-3 text-base leading-relaxed text-muted">
                Send the link and one line about why it helped. A maintainer checks it
                before it goes live. No account, no uploads.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/contribute" className={buttonStyles({ size: "lg" })}>
                Share a link
                <ArrowUpRight className="size-4" aria-hidden />
              </Link>
              <a
                href="https://github.com/engrtarun/blackstudy/issues/new/choose"
                target="_blank"
                rel="noopener noreferrer"
                className={buttonStyles({ variant: "outline", size: "lg" })}
              >
                Open an issue
              </a>
            </div>
          </div>
        </div>
      </section>

      <FounderQuoteSection />

    </>
  );
}
