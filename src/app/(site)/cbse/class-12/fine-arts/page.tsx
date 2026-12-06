import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { getDownloadEnv } from "@/lib/download-env";
import { getDownloadTargets } from "@/lib/video-download";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { buttonStyles } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section";
import { pageMetadata } from "@/lib/seo/metadata";
import { PaperRow, SourceRow } from "@/components/cbse/rows";
import { YouTubeCard } from "@/components/media/youtube-card";
import {
  fineArts,
  fineArtsDateSheet,
  fineArtsExamLinks,
  fineArtsLearnLinks,
  fineArtsNotesLinks,
  fineArtsPapers,
  fineArtsPracticeLinks,
  fineArtsPracticePapers,
  fineArtsStartHere,
  fineArtsUnits,
  fineArtsUpdates,
} from "@/data/cbse-class-12";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Class 12 Fine Arts (049–052), CBSE 2026–27",
  description:
    "CBSE Class 12 Fine Arts syllabus, full-syllabus revision, the 2026 theory paper with the official marking scheme, and the date sheet.",
  path: "/cbse/class-12/fine-arts",
  ogEyebrow: "CBSE · CLASS 12",
  ogCode: "049–052",
});

const sections = [
  { id: "start", label: "Start here" },
  { id: "learn", label: "Learn" },
  { id: "notes", label: "Notes" },
  { id: "practice", label: "Practice" },
  { id: "exam", label: "Exam prep" },
  { id: "updates", label: "Updates" },
];

const plan = [
  {
    title: "Rajasthani and Pahari schools",
    body: "Learn two paintings from each. Fix the artist, title, patron and the one style detail that identifies it.",
  },
  {
    title: "Mughal and Deccan schools",
    body: "Compare Mughal naturalism with Deccan colour. Learn the court artists and the manuscript each work belongs to.",
  },
  {
    title: "The Bengal School",
    body: "Abanindranath, Gaganendranath and Nandalal. Know the wash technique and why the revival mattered.",
  },
  {
    title: "Modern trends",
    body: "Amrita Sher-Gil, Husain, Raza and Souza. One work and one clear line on each artist.",
  },
  {
    title: "Practical and portfolio",
    body: "Finish the composition and the portfolio. Do not change the medium in the last week.",
  },
  {
    title: "Full paper",
    body: "Do the 2026 theory paper in one hour. Mark it with the official scheme.",
  },
  {
    title: "Only what you got wrong",
    body: "The five works you cannot identify. No new school of painting on the last day.",
  },
];

const checklist = [
  "Name the school, the artist and the title before you describe the work.",
  "Write what you see first, then the style, then the patron.",
  "The theory paper is 30 marks. Do not treat it like a 70-mark paper.",
  "Keep the mounted practical work flat and take the portfolio to every exam.",
  "Describe the composition in words. Labels and direction carry marks.",
  "Keep five minutes to check the spellings of artists and titles.",
];

function PageSection({
  id,
  eyebrow,
  title,
  description,
  children,
  className,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      className={cn("scroll-mt-20 px-5 py-12 md:px-10 md:py-16", className)}
    >
      <div className="mx-auto max-w-6xl">
        <SectionHeading eyebrow={eyebrow} title={title} description={description} />
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

export default async function FineArtsPage() {
  const downloads = await getDownloadTargets(
    await getDownloadEnv(),
    fineArts.oneShot.youtubeId,
  );

  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Breadcrumbs
            items={[
              { name: "BlackStudy", href: "/" },
              { name: "Courses", href: "/courses" },
              { name: "Class 12 CBSE", href: "/courses/class-12-cbse" },
              { name: "Fine Arts (049–052)" },
            ]}
            className="mb-4"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/subjects"
              className="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted hover:text-paper"
            >
              <ArrowLeft className="size-3" aria-hidden />
              All subjects
            </Link>
            <span className="label text-muted">Checked {fineArts.checked}</span>
          </div>

          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center">
            <div>
              <div className="flex flex-wrap gap-2">
                <Badge>{fineArts.board}</Badge>
                <Badge>{fineArts.classLabel}</Badge>
                <Badge>{fineArts.code}</Badge>
                <Badge tone="lime">{fineArts.session}</Badge>
              </div>

              <h1 className="mt-5 max-w-3xl font-serif text-4xl leading-[1.05] tracking-[-0.02em] text-paper md:text-6xl">
                {fineArts.name}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted md:text-lg">
                {fineArts.intro}
              </p>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
                {fineArts.description}
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="#start" className={buttonStyles({ size: "lg" })}>
                  Start here
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <a
                  href={fineArts.oneShot.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonStyles({ variant: "outline", size: "lg" })}
                >
                  Watch the revision
                  <ArrowUpRight className="size-4" aria-hidden />
                </a>
              </div>
            </div>

            <div>
              {/* The supplied cover, enhanced and cropped to 2:1. Decorative. */}
              <div className="relative aspect-[2/1] overflow-hidden rounded-lg border border-line bg-forest">
                <Image
                  src={fineArts.cover}
                  alt=""
                  width={1536}
                  height={768}
                  priority
                  sizes="(min-width: 1024px) 440px, 90vw"
                  className="size-full object-cover"
                />
              </div>
              <p className="label mt-2 text-muted">Class 12 Fine Arts · CBSE 049–052</p>
            </div>
          </div>

          <dl className="mt-9 grid border-y border-line sm:grid-cols-3">
            <div className="py-4 sm:pr-5">
              <dt className="label text-muted">Schools of art</dt>
              <dd className="mt-1 font-serif text-2xl text-paper">6</dd>
            </div>
            <div className="border-t border-line py-4 sm:border-l sm:border-t-0 sm:px-5">
              <dt className="label text-muted">Marks</dt>
              <dd className="mt-1 font-serif text-2xl text-paper">30 + 70</dd>
            </div>
            <div className="border-t border-line py-4 sm:border-l sm:border-t-0 sm:px-5">
              <dt className="label text-muted">Board exam</dt>
              <dd className="mt-1 font-serif text-2xl text-paper">{fineArts.examDate}</dd>
            </div>
          </dl>

          <nav aria-label="On this page" className="mt-6 flex gap-2 overflow-x-auto pb-1">
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="shrink-0 rounded-full border border-line px-3.5 py-2 text-sm text-muted transition-colors hover:border-paper/40 hover:text-paper"
              >
                {section.label}
              </a>
            ))}
          </nav>
        </div>
      </section>

      <PageSection
        id="start"
        eyebrow="01 · Start here"
        title="Three things before the first painting."
        description="Read the syllabus. Watch the full-syllabus revision. Then open the 2026 paper. The order matters more than the hours."
      >
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
          <ol className="border-y border-line">
            {fineArtsStartHere.map((item, index) => (
              <li
                key={item.href}
                className="grid grid-cols-[2.5rem_1fr] gap-4 border-t border-line py-5 first:border-t-0"
              >
                <span className="font-serif text-2xl leading-none text-line">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <p className="label text-muted">{item.kind}</p>
                  <h3 className="mt-1 font-serif text-xl leading-snug text-paper">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{item.description}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <a
                      href={index === 1 ? "#one-shot" : item.href}
                      {...(index === 1
                        ? {}
                        : { target: "_blank", rel: "noopener noreferrer" })}
                      className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-lime transition-colors hover:text-paper"
                    >
                      {index === 0 ? "Open syllabus" : index === 1 ? "Watch below" : "Open paper"}
                      <ArrowUpRight className="size-3.5" aria-hidden />
                    </a>
                    <span className="label text-muted">{item.source}</span>
                    {item.status ? (
                      <Badge tone={item.status === "Available" ? "neutral" : "lime"}>
                        {item.status}
                      </Badge>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ol>

          <div>
            <YouTubeCard
              id="one-shot"
              video={fineArts.oneShot}
              downloads={downloads}
            />
            <p className="mt-3 text-xs leading-relaxed text-muted">
              One revision, not a substitute for the syllabus. Learn the names from the PDF first.
            </p>
          </div>
        </div>

        <div className="mt-12">
          <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
            <h3 className="font-serif text-2xl text-paper">The theory syllabus</h3>
            <p className="label text-muted">30 marks</p>
          </div>

          {fineArtsUnits.map((unit) => (
            <div
              key={unit.name}
              className="grid gap-2 border-t border-line py-4 sm:grid-cols-[13rem_minmax(0,1fr)_5rem] sm:items-baseline sm:gap-6"
            >
              <h4 className="text-sm font-medium text-paper">{unit.name}</h4>
              <p className="text-sm leading-relaxed text-muted">{unit.chapters.join(" · ")}</p>
              <p className="label text-muted sm:text-right">Theory</p>
            </div>
          ))}

          <p className="border-t border-line pt-3 text-xs leading-relaxed text-muted">
            The theory paper is 30 marks. The 70-mark practical is assessed in school, so ask your
            teacher for the portfolio and project deadlines before the last week.
          </p>
        </div>
      </PageSection>

      <PageSection
        id="learn"
        eyebrow="02 · Learn and understand"
        title="The whole theory syllabus, in order."
        description="CBSE does not publish a chapter-wise video course for Fine Arts. Use the syllabus as the chapter list and the revision for the second pass."
        className="border-t border-line"
      >
        <div className="border-b border-line">
          {fineArtsLearnLinks.map((item) => (
            <SourceRow key={item.href} item={item} />
          ))}
        </div>
      </PageSection>

      <PageSection
        id="notes"
        eyebrow="03 · Notes and books"
        title="Notes you can revise from."
        description="There is no NCERT textbook for this paper. The syllabus and the marking scheme are the two official documents that matter."
        className="border-t border-line"
      >
        <div className="border-b border-line">
          {fineArtsNotesLinks.map((item) => (
            <SourceRow key={item.href} item={item} />
          ))}
        </div>
      </PageSection>

      <PageSection
        id="practice"
        eyebrow="04 · Practice and papers"
        title="One official paper. With answers."
        description="CBSE published the 2026 Fine Arts paper with its marking scheme. That is the paper to attempt under time."
        className="border-t border-line"
      >
        <div className="border-l-2 border-lime pl-4">
          <p className="max-w-3xl text-sm leading-relaxed text-paper">
            Only papers with the official CBSE marking scheme are listed. Older Painting papers
            are paper-only, so they are left out instead of being listed without answers.
          </p>
        </div>

        <h3 className="mt-10 font-serif text-2xl text-paper">Previous year paper</h3>
        <div className="mt-4 border-b border-line">
          {fineArtsPapers.map((item) => (
            <PaperRow key={item.label} item={item} />
          ))}
        </div>

        {fineArtsPracticePapers.length > 0 ? (
          <>
            <h3 className="mt-12 font-serif text-2xl text-paper">Sample and practice papers</h3>
            <div className="mt-4 border-b border-line">
              {fineArtsPracticePapers.map((item) => (
                <PaperRow key={item.label} item={item} />
              ))}
            </div>
          </>
        ) : (
          <p className="mt-6 border-t border-line pt-4 text-sm leading-relaxed text-muted">
            CBSE does not publish a sample paper for Fine Arts. The 2026 board paper is the only
            official paper with a scheme, and it is enough for one timed attempt.
          </p>
        )}

        {fineArtsPracticeLinks.length > 0 ? (
          <>
            <h3 className="mt-12 font-serif text-2xl text-paper">Chapter-wise questions</h3>
            <div className="mt-4 border-b border-line">
              {fineArtsPracticeLinks.map((item) => (
                <SourceRow key={item.href} item={item} />
              ))}
            </div>
          </>
        ) : null}
      </PageSection>

      <PageSection
        id="exam"
        eyebrow="05 · Exam preparation"
        title="Plan backwards from the date sheet."
        description="Theory is 30 marks and one hour. The practical and portfolio carry the other 70."
        className="border-t border-line"
      >
        <div className="border-b border-line">
          {fineArtsExamLinks.map((item) => (
            <SourceRow key={item.href} item={item} />
          ))}
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-2">
          <div>
            <h3 className="font-serif text-2xl text-paper">7-day plan</h3>
            <ol className="mt-4 border-y border-line">
              {plan.map((item, index) => (
                <li
                  key={item.title}
                  className="grid grid-cols-[3.5rem_1fr] gap-3 border-t border-line py-4 first:border-t-0"
                >
                  <span className="label text-muted">Day {7 - index}</span>
                  <div>
                    <p className="text-sm font-medium text-paper">{item.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{item.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <h3 className="font-serif text-2xl text-paper">Last-minute checklist</h3>
            <ul className="mt-4 border-y border-line">
              {checklist.map((item) => (
                <li
                  key={item}
                  className="flex gap-3 border-t border-line py-4 first:border-t-0"
                >
                  <Check className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />
                  <p className="text-sm leading-relaxed text-muted">{item}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </PageSection>

      <PageSection
        id="updates"
        eyebrow="06 · Latest updates"
        title="Dates, papers and the current set."
        description="Everything here points to CBSE. Nothing is reposted."
        className="border-t border-line"
      >
        <div className="border-b border-line">
          <SourceRow item={fineArtsDateSheet} />
          {fineArtsUpdates.map((item) => (
            <PaperRow key={item.label} item={item} />
          ))}
        </div>

        <p className="mt-4 text-xs leading-relaxed text-muted">
          Fine Arts 049–052 theory is on {fineArts.examDay}, {fineArts.examDate}, {fineArts.examTime}.
          The practical is assessed in school and is not on the board date sheet.
        </p>
      </PageSection>

      <section className="border-t border-line px-5 py-10 md:px-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            All links checked on {fineArts.checked}. Papers and syllabus point to CBSE. Videos open
            on YouTube.
          </p>
          <Link
            href="/contribute"
            className="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted transition-colors hover:text-lime"
          >
            Report a broken link
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </section>
    </>
  );
}
