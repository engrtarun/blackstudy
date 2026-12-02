import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Star } from "lucide-react";
import {
  getCatalogTotals,
  getLatest,
  getSemesterSummary,
  getSubjectsWithCounts,
  listPublicReviews,
} from "@/db/queries";
import { ExamBanner } from "@/components/exam-schedule";
import { SearchPill } from "@/components/search-pill";
import { Eyebrow, SectionHeading } from "@/components/ui/section";
import { ResourceRow } from "@/components/resource-row";
import { Stars } from "@/components/stars";
import { buttonStyles } from "@/components/ui/button";
import { examSessions, paperPhase } from "@/data/exams";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "A shared study library",
  description:
    "Notes, previous-year papers, videos, and references for BCA — collected by students, open to everyone.",
  alternates: { canonical: "/" },
};

const popular = [
  { label: "Semester 3", href: "/library?semester=3" },
  { label: "Question papers", href: "/papers" },
  { label: "DBMS", href: "/library?q=DBMS" },
  { label: "Operating Systems", href: "/library?q=Operating+Systems" },
];

export default async function HomePage() {
  const [latest, semesters, totals, subjects, reviewData] =
    await Promise.all([
      getLatest(6),
      getSemesterSummary(),
      getCatalogTotals(),
      getSubjectsWithCounts(),
      listPublicReviews({ pageSize: 3, forHome: true }),
    ]);

  const examSlugs = examSessions[0].papers.map((p) => p.subjectSlug).filter(Boolean);
  const sem3Subjects = subjects
    .filter((s) => s.semester === 3 && examSlugs.includes(s.slug))
    .sort((a, b) => examSlugs.indexOf(a.slug) - examSlugs.indexOf(b.slug));

  return (
    <>
      <ExamBanner session={examSessions[0]} />

      {/* Dribbble-style hero: search pill front and centre */}
      <section className="border-b border-line px-5 py-6 md:px-10 md:py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-3 md:flex-row md:items-center md:justify-between">
          <SearchPill />
          <p className="max-w-xs text-xs leading-relaxed text-muted/60">
            Search by subject, chapter, paper, or resource title. No account needed.
          </p>
        </div>
      </section>

      <section className="relative overflow-hidden border-b border-line px-5 pt-14 pb-20 md:px-10 md:pt-20 md:pb-28">
        <div aria-hidden className="dot-grid pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative px-5 pb-14 pt-14 md:px-10 md:pb-20 md:pt-20">
          <div className="mx-auto max-w-6xl">
            <Eyebrow className="rise">Open catalog, no account needed</Eyebrow>
            <h1 className="rise mt-6 max-w-4xl font-serif text-[2.75rem] font-normal leading-[0.98] tracking-[-0.03em] text-paper sm:text-6xl md:text-7xl">
              The shelf your syllabus assumes you already have.
            </h1>
            <p className="rise-late mt-6 max-w-xl text-base leading-relaxed text-muted md:text-lg">
              Notes, previous-year papers, lectures, and references for BCA — collected by
              students, checked by maintainers, open to everyone.
            </p>

            <div className="rise-later mt-5 flex flex-wrap items-center gap-2">
              <span className="label text-muted/50">Popular</span>
              {popular.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-full border border-line px-3 py-1 text-xs text-muted transition-colors hover:border-paper/40 hover:text-paper"
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <dl className="mt-14 grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4">
              {[
                { value: totals.resources, label: "Resources" },
                { value: totals.subjects, label: "Subjects" },
                { value: semesters.length, label: "Semesters" },
                { value: totals.reviews, label: "Reader reviews" },
              ].map((stat) => (
                <div key={stat.label} className="bg-ink px-4 py-4 sm:px-5 sm:py-5">
                  <dt className="label text-muted/60">{stat.label}</dt>
                  <dd className="mt-1 font-serif text-3xl text-paper">
                    {String(stat.value).padStart(2, "0")}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Subject cards: the five semester-3 exam subjects */}
      <section className="px-5 py-14 md:px-10 md:py-20">
        <div className="mx-auto max-w-6xl">
          <SectionHeading
            eyebrow="Semester 3 · BCA · December 2026"
            title="Your exam subjects, one tap away"
            description="Pick a subject to see all its notes, videos, papers, and references — everything for the paper, in one place."
            action={
              <Link
                href="/library?semester=3"
                className="label inline-flex items-center gap-2 text-muted hover:text-lime"
              >
                All semester-3 material
                <ArrowUpRight className="size-3.5" aria-hidden />
              </Link>
            }
          />

          <ul className="mt-10 grid gap-6 md:grid-cols-3 lg:grid-cols-5">
            {sem3Subjects.map((subject) => {
              const paper = examSessions[0].papers.find((p) => p.subjectSlug === subject.slug);
              // eslint-disable-next-line react-hooks/purity
              const phase = paper ? paperPhase(paper, Date.now()) : "upcoming";
              return (
                <li key={subject.id} className="group relative rounded-lg border border-line bg-ink overflow-hidden hover:border-lime/50 transition-all duration-200">
                  <Link
                    href={`/subjects/${subject.slug}`}
                    className="block h-full p-5 sm:p-6"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="label text-muted">{subject.code}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[0.65rem] font-mono ${
                          phase === "done"
                            ? "bg-emerald/10 text-emerald border border-emerald/30"
                            : phase === "live"
                              ? "bg-amber/10 text-amber border border-amber/30"
                              : "bg-lime/10 text-ink border border-lime/30"
                        }`}
                      >
                        {phase === "done" ? "Finished" : phase === "live" ? "Live" : "Upcoming"}
                      </span>
                    </div>
                    <h3 className="mt-1 font-serif text-xl leading-snug text-paper group-hover:text-lime transition-colors">
                      {subject.name}
                    </h3>
                    <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted">
                      {subject.description}
                    </p>
                    <div className="mt-6 flex items-center justify-between text-xs text-muted/60">
                      <span>
                        {subject.resourceCount} resource{subject.resourceCount !== 1 ? "s" : ""}
                      </span>
                      <ArrowRight className="size-3.5 text-line group-hover:text-lime transition-colors" aria-hidden />
                    </div>
                  </Link>
                  <div className="absolute inset-x-0 bottom-0 h-[3px] bg-lime scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300" />
                </li>
              );
            })}
          </ul>

          {sem3Subjects.length === 0 && (
            <p className="mt-8 border-t border-line pt-6 text-sm text-muted">
              No subjects yet. Seed the catalog or wait for the first contribution.
            </p>
          )}
        </div>
      </section>

      <section className="px-5 py-14 md:px-10 md:py-20">
        <div className="mx-auto max-w-6xl">
          <SectionHeading
            eyebrow="Recently added"
            title="What landed this week"
            description="New links are checked for source, subject fit, and copyright before they appear here."
            action={
              <Link
                href="/library?sort=newest"
                className="label inline-flex items-center gap-2 text-muted hover:text-lime"
              >
                Newest first
                <ArrowUpRight className="size-3.5" aria-hidden />
              </Link>
            }
          />
          <div className="mt-6 border-b border-line">
            {latest.map((resource, index) => (
              <ResourceRow key={resource.id} resource={resource} index={index} />
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-line px-5 py-14 md:px-10 md:py-20">
        <div className="mx-auto max-w-6xl">
          <SectionHeading
            eyebrow="From the readers"
            title="What students actually said"
            description="Reviews carry a display name, not an account. They are published immediately and moderated afterwards."
            action={
              <Link href="/reviews" className="label inline-flex items-center gap-2 text-muted hover:text-lime">
                All reviews
                <ArrowUpRight className="size-3.5" aria-hidden />
              </Link>
            }
          />

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {reviewData.items.map((review) => (
              <figure key={review.id} className="flex flex-col border-l border-line pl-5">
                <Stars rating={review.rating} />
                <blockquote className="mt-4 font-serif text-lg leading-snug text-paper">
                  “{review.body}”
                </blockquote>
                <figcaption className="mt-auto pt-5 text-sm text-muted">
                  <span className="text-paper">{review.name}</span>
                  {review.course ? ` · ${review.course}` : ""}
                  <span className="mt-1 block text-xs text-muted/60">
                    {review.resourceSlug ? (
                      <Link href={`/library/${review.resourceSlug}`} className="hover:text-paper">
                        On {review.resourceTitle}
                      </Link>
                    ) : (
                      "On the library"
                    )}
                    {" · "}
                    {formatDate(review.createdAt)}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>

          {reviewData.items.length === 0 ? (
            <div className="mt-8 flex items-center gap-3 border-t border-line pt-6 text-sm text-muted">
              <Star className="size-4" aria-hidden />
              No reviews yet. Be the first to say what worked.
            </div>
          ) : null}
        </div>
      </section>

      <section className="px-5 py-14 md:px-10 md:py-20">
        <div className="dot-grid mx-auto max-w-6xl rounded-lg border border-line bg-forest/50 p-6 md:p-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-xl">
              <Eyebrow>Contribute</Eyebrow>
              <h2 className="mt-4 font-serif text-3xl leading-tight tracking-[-0.02em] text-paper md:text-4xl">
                Know a link that belongs here?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Send a public URL and two sentences about why it helps. A maintainer checks the
                source and the copyright position before it goes live. No account, no upload.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/contribute" className={buttonStyles({ size: "lg" })}>
                Suggest material
                <ArrowUpRight className="size-4" aria-hidden />
              </Link>
              <a
                href="https://github.com/engrtarun/blackstudy/issues/new/choose"
                className={buttonStyles({ variant: "outline", size: "lg" })}
              >
                Open an issue
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Dribbble-style subject marquee: a never-ending scroll of the catalog */}
      <section
        aria-label="Subjects in the library"
        className="marquee overflow-hidden border-t border-line bg-forest/30 py-6 md:py-8"
      >
        <div className="marquee-track flex w-max items-center gap-10 md:gap-14">
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1} className="flex items-center gap-10 md:gap-14">
              {subjects.map((subject) => (
                <li key={`${copy}-${subject.id}`} className="flex items-center gap-10 md:gap-14">
                  <Link
                    href={`/subjects/${subject.slug}`}
                    className="group flex items-center gap-3 whitespace-nowrap text-lg text-muted transition-colors hover:text-lime md:text-xl"
                  >
                    <span
                      aria-hidden
                      className="size-1.5 shrink-0 rounded-full bg-lime/50 transition-colors group-hover:bg-lime"
                    />
                    {subject.name}
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </section>
    </>
  );
}
