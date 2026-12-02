import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Search, Star } from "lucide-react";
import { getCatalogTotals, getFeatured, getLatest, getSemesterSummary, listPublicReviews } from "@/db/queries";
import { ExamBanner } from "@/components/exam-schedule";
import { Eyebrow, SectionHeading } from "@/components/ui/section";
import { ResourceRow } from "@/components/resource-row";
import { Stars } from "@/components/stars";
import { buttonStyles } from "@/components/ui/button";
import { examSessions } from "@/data/exams";
import { formatDate, kindLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "A shared study library",
  description:
    "Notes, previous-year papers, videos, and references for BCA and other programmes. Search the catalog, read reviews, and contribute a link without creating an account.",
  alternates: { canonical: "/" },
};

const popular = [
  { label: "Semester 3", href: "/library?semester=3" },
  { label: "Question papers", href: "/papers" },
  { label: "DBMS", href: "/library?q=DBMS" },
  { label: "Operating Systems", href: "/library?q=Operating+Systems" },
];

export default async function HomePage() {
  const [featured, latest, semesters, totals, reviewData] = await Promise.all([
    getFeatured(4),
    getLatest(6),
    getSemesterSummary(),
    getCatalogTotals(),
    listPublicReviews({ pageSize: 3, forHome: true }),
  ]);

  const startHere = featured.length > 0 ? featured : latest.slice(0, 4);

  return (
    <>
      <ExamBanner session={examSessions[0]} />
      <section className="relative overflow-hidden border-b border-line">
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

            <form action="/library" className="rise-late mt-9 max-w-2xl">
              <div className="flex items-center gap-2 border-b border-line pb-2 focus-within:border-lime">
                <Search className="size-5 shrink-0 text-muted" aria-hidden />
                <label htmlFor="home-search" className="sr-only">
                  Search the library
                </label>
                <input
                  id="home-search"
                  name="q"
                  type="search"
                  maxLength={80}
                  placeholder="Search a subject, chapter, or paper…"
                  className="h-11 min-w-0 flex-1 bg-transparent text-base text-paper outline-none placeholder:text-muted/60 md:text-lg"
                />
                <button type="submit" aria-label="Search" className={buttonStyles({ size: "sm" })}>
                  Search
                  <ArrowRight className="size-3.5" aria-hidden />
                </button>
              </div>
            </form>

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

      <section className="px-5 py-14 md:px-10 md:py-20">
        <div className="mx-auto max-w-6xl">
          <SectionHeading
            eyebrow="Start here"
            title="Four entries worth opening first"
            description="A mix of notes, references, and lectures that cover the ground most students ask about."
            action={
              <Link href="/library" className="label inline-flex items-center gap-2 text-muted hover:text-lime">
                All material
                <ArrowUpRight className="size-3.5" aria-hidden />
              </Link>
            }
          />

          {startHere.length > 0 ? (
            <ol className="mt-8 grid gap-px border border-line bg-line sm:grid-cols-2">
              {startHere.map((resource, index) => (
                <li key={resource.id} className="group relative bg-ink">
                  <Link href={`/library/${resource.slug}`} className="flex h-full flex-col p-5 md:p-7">
                    <div className="flex items-center justify-between">
                      <span className="label text-muted/60">
                        {String(index + 1).padStart(2, "0")} · {kindLabel(resource.kind)}
                      </span>
                      <ArrowUpRight
                        className="size-4 text-line transition-colors group-hover:text-lime"
                        aria-hidden
                      />
                    </div>
                    <h3 className="mt-8 max-w-md font-serif text-2xl leading-tight tracking-[-0.015em] text-paper transition-colors group-hover:text-lime md:text-[1.75rem]">
                      {resource.title}
                    </h3>
                    <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted">
                      {resource.description}
                    </p>
                    <p className="label mt-auto pt-8 text-muted/60">
                      {resource.subject.code} · Sem {resource.semester}
                      {resource.chapter ? ` · ${resource.chapter}` : ""}
                    </p>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-8 border-t border-line pt-6 text-sm text-muted">
              The catalog is empty. Seed the local database or approve a contribution.
            </p>
          )}
        </div>
      </section>

      <section className="border-y border-line bg-forest/30 px-5 py-14 md:px-10 md:py-20">
        <div className="mx-auto max-w-6xl">
          <SectionHeading
            eyebrow="By semester"
            title="Find your term, then narrow down"
            description="Every subject in the catalog, organised the way the syllabus is."
          />
          <div className="mt-8 grid grid-cols-2 gap-px border border-line bg-line md:grid-cols-3 lg:grid-cols-6">
            {semesters.map((semester) => (
              <Link
                key={semester.semester}
                href={`/library?semester=${semester.semester}`}
                className="group bg-ink p-4 transition-colors hover:bg-card md:p-5"
              >
                <p className="font-serif text-4xl leading-none text-line transition-colors group-hover:text-lime">
                  {String(semester.semester).padStart(2, "0")}
                </p>
                <p className="label mt-5 text-paper">Semester {semester.semester}</p>
                <p className="mt-1 text-xs text-muted">
                  {semester.subjects} subjects · {semester.resources} resources
                </p>
              </Link>
            ))}
          </div>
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
    </>
  );
}
