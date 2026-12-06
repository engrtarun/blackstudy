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
  dateSheet,
  examLinks,
  learnLinks,
  maths,
  notesLinks,
  papers,
  practiceLinks,
  practicePapers,
  startHere,
  units,
  updates,
} from "@/data/cbse-class-12";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Class 12 Mathematics (041), CBSE 2026–27",
  description:
    "CBSE Class 12 Maths syllabus, one-shot revision, handwritten notes, NCERT books and 5 years of papers with official marking schemes.",
  path: "/cbse/class-12/maths",
  image: "/subjects/class-12-maths.jpg",
  ogEyebrow: "CBSE · CLASS 12",
  ogCode: "041",
});

const sections = [
  { id: "start", label: "Start here" },
  { id: "learn", label: "Videos" },
  { id: "notes", label: "Notes" },
  { id: "practice", label: "Papers" },
  { id: "exam", label: "Exam prep" },
  { id: "updates", label: "Updates" },
];

const plan = [
  {
    title: "Calculus, part 1",
    body: "Integrals first. They feed differential equations and application of integrals.",
  },
  {
    title: "Calculus, part 2",
    body: "Differential equations and application of integrals. Write the full solution, not just the answer.",
  },
  {
    title: "Vectors and 3D",
    body: "14 marks. Practise shortest distance, angle between lines and the equation of a plane.",
  },
  {
    title: "Algebra",
    body: "10 marks. Matrices and determinants, then one system of equations by the inverse method.",
  },
  {
    title: "Relations, functions and probability",
    body: "8 marks each. Inverse trig graphs, then Bayes' theorem and conditional probability.",
  },
  {
    title: "Full paper",
    body: "Do the 2026 paper in 3 hours. Mark it with the official scheme.",
  },
  {
    title: "Only what you got wrong",
    body: "Formula sheet and flagged questions. No new chapter on the last day.",
  },
];

const checklist = [
  "Write the formula before you substitute numbers.",
  "Show every step. The marking scheme gives marks step by step.",
  "Read both options in the 33% internal choice before you start.",
  "Carry + C on every indefinite integral.",
  "Do not leave 1-mark MCQs blank. There is no negative marking.",
  "Keep 15 minutes at the end for checking.",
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

export default async function MathsPage() {
  const downloads = await getDownloadTargets(
    await getDownloadEnv(),
    maths.oneShot.youtubeId,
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
              { name: "Mathematics (041)" },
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
            <span className="label text-muted">Checked {maths.checked}</span>
          </div>

          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center">
            <div>
              <div className="flex flex-wrap gap-2">
                <Badge>{maths.board}</Badge>
                <Badge>{maths.classLabel}</Badge>
                <Badge>{maths.code}</Badge>
                <Badge tone="lime">{maths.session}</Badge>
              </div>

              <h1 className="mt-5 max-w-3xl font-serif text-4xl leading-[1.05] tracking-[-0.02em] text-paper md:text-6xl">
                {maths.name}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted md:text-lg">
                {maths.intro}
              </p>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
                {maths.description}
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="#start" className={buttonStyles({ size: "lg" })}>
                  Start here
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <a
                  href={maths.oneShot.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonStyles({ variant: "outline", size: "lg" })}
                >
                  Watch the one-shot
                  <ArrowUpRight className="size-4" aria-hidden />
                </a>
              </div>
            </div>

            <div>
              {/* The supplied cover, used at its native 2:1 ratio. Decorative. */}
              <div className="relative aspect-[2/1] overflow-hidden rounded-lg border border-line bg-forest">
                <Image
                  src={maths.cover}
                  alt=""
                  width={1024}
                  height={512}
                  priority
                  sizes="(min-width: 1024px) 440px, 90vw"
                  className="size-full object-cover"
                />
              </div>
              <p className="label mt-2 text-muted">Class 12 Mathematics · CBSE 041</p>
            </div>
          </div>

          <dl className="mt-9 grid border-y border-line sm:grid-cols-3">
            <div className="py-4 sm:pr-5">
              <dt className="label text-muted">Chapters</dt>
              <dd className="mt-1 font-serif text-2xl text-paper">13</dd>
            </div>
            <div className="border-t border-line py-4 sm:border-l sm:border-t-0 sm:px-5">
              <dt className="label text-muted">Marks</dt>
              <dd className="mt-1 font-serif text-2xl text-paper">80 + 20</dd>
            </div>
            <div className="border-t border-line py-4 sm:border-l sm:border-t-0 sm:px-5">
              <dt className="label text-muted">Board exam</dt>
              <dd className="mt-1 font-serif text-2xl text-paper">{maths.examDate}</dd>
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
        title="Three things before chapter one."
        description="Read the syllabus. Watch the one-shot. Then open your notes. The order matters more than the hours."
      >
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
          <ol className="border-y border-line">
            {startHere.map((item, index) => (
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
                      {index === 0 ? "Open syllabus" : index === 1 ? "Watch below" : "Open notes"}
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
              video={maths.oneShot}
              downloads={downloads}
            />
            <p className="mt-3 text-xs leading-relaxed text-muted">
              One-shot means revision. The full course is in the next section.
            </p>
          </div>
        </div>

        <div className="mt-12">
          <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
            <h3 className="font-serif text-2xl text-paper">The 13 chapters</h3>
            <p className="label text-muted">80 marks</p>
          </div>

          {units.map((unit) => (
            <div
              key={unit.name}
              className="grid gap-2 border-t border-line py-4 sm:grid-cols-[13rem_minmax(0,1fr)_5rem] sm:items-baseline sm:gap-6"
            >
              <h4 className="text-sm font-medium text-paper">{unit.name}</h4>
              <p className="text-sm leading-relaxed text-muted">{unit.chapters.join(" · ")}</p>
              <p className="label text-muted sm:text-right">{unit.marks} marks</p>
            </div>
          ))}

          <p className="border-t border-line pt-3 text-xs leading-relaxed text-muted">
            Unit marks are from the 2026–27 syllabus. CBSE sets no chapter-wise weightage, so
            cover every chapter.
          </p>
        </div>
      </PageSection>

      <PageSection
        id="learn"
        eyebrow="02 · Learn and understand"
        title="The full course, chapter by chapter."
        description="Use the complete playlist for the first pass. Use the chapter videos when one topic refuses to stick."
        className="border-t border-line"
      >
        <div className="border-b border-line">
          {learnLinks.map((item) => (
            <SourceRow key={item.href} item={item} />
          ))}
        </div>
      </PageSection>

      <PageSection
        id="notes"
        eyebrow="03 · Notes and books"
        title="Notes you can revise from."
        description="Handwritten notes for the second pass. NCERT for the first read. Solutions when an exercise will not open."
        className="border-t border-line"
      >
        <div className="border-b border-line">
          {notesLinks.map((item) => (
            <SourceRow key={item.href} item={item} />
          ))}
        </div>
      </PageSection>

      <PageSection
        id="practice"
        eyebrow="04 · Practice and papers"
        title="Five years of papers. Every one with answers."
        description="Start with 2025 or 2024, then keep 2026 for a full timed attempt."
        className="border-t border-line"
      >
        <div className="border-l-2 border-lime pl-4">
          <p className="max-w-3xl text-sm leading-relaxed text-paper">
            Every paper below has the official CBSE marking scheme. That is what Verified means.
            No paper is listed without answers.
          </p>
        </div>

        <h3 className="mt-10 font-serif text-2xl text-paper">Previous year papers, 2022–2026</h3>
        <div className="mt-4 border-b border-line">
          {papers.map((item) => (
            <PaperRow key={item.label} item={item} />
          ))}
        </div>

        <h3 className="mt-12 font-serif text-2xl text-paper">Sample and practice papers</h3>
        <div className="mt-4 border-b border-line">
          {practicePapers.map((item) => (
            <PaperRow key={item.label} item={item} />
          ))}
        </div>

        <h3 className="mt-12 font-serif text-2xl text-paper">Chapter-wise questions</h3>
        <div className="mt-4 border-b border-line">
          {practiceLinks.map((item) => (
            <SourceRow key={item.href} item={item} />
          ))}
        </div>
      </PageSection>

      <PageSection
        id="exam"
        eyebrow="05 · Exam preparation"
        title="Plan backwards from 9 March 2027."
        description="The paper is 80 marks in 3 hours. Course work and activities carry the other 20."
        className="border-t border-line"
      >
        <div className="border-b border-line">
          {examLinks.map((item) => (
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
        title="Dates, papers and the current sample set."
        description="Everything here points to CBSE. Nothing is reposted."
        className="border-t border-line"
      >
        <div className="border-b border-line">
          <SourceRow item={dateSheet} />
          {updates.map((item) => (
            <PaperRow key={item.label} item={item} />
          ))}
        </div>

        <p className="mt-4 text-xs leading-relaxed text-muted">
          Maths 041 is on {maths.examDay}, {maths.examDate}, {maths.examTime}. Check the date
          sheet again before the exam in case CBSE changes the schedule.
        </p>
      </PageSection>

      <section className="border-t border-line px-5 py-10 md:px-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            All links checked on {maths.checked}. Papers and syllabus point to CBSE and NCERT.
            Videos open on YouTube.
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
