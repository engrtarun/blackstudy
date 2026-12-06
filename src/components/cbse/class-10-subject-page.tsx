import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { buttonStyles } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section";
import { PaperRow, SourceRow } from "@/components/cbse/rows";
import type { SourceLink } from "@/data/cbse-class-12";
import type { Class10Subject } from "@/data/cbse-class-10";
import { cn } from "@/lib/utils";

function PageSection({
  id,
  eyebrow,
  title,
  description,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20 px-5 py-12 md:px-10 md:py-16">
      <div className="mx-auto max-w-6xl">
        <SectionHeading eyebrow={eyebrow} title={title} description={description} />
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

function SourceList({ items }: { items: SourceLink[] }) {
  return (
    <div>
      {items.map((item) => (
        <SourceRow key={item.href} item={item} />
      ))}
    </div>
  );
}

/** Shared renderer for the curated Class 10 CBSE subject pages. */
export function Class10SubjectPage({ subject }: { subject: Class10Subject }) {
  const sections = [
    { id: "start", label: "Start here" },
    { id: "course", label: "Course structure" },
    { id: "plan", label: "Study plan" },
    { id: "resources", label: "Resources" },
    { id: "papers", label: "Papers" },
    { id: "exam", label: "Exam prep" },
  ];

  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Breadcrumbs
            items={[
              { name: "BlackStudy", href: "/" },
              { name: "Courses", href: "/courses" },
              { name: "Class 10 CBSE", href: "/courses/class-10-cbse" },
              { name: subject.name },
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
            <span className="label text-muted">Checked {subject.checked}</span>
          </div>

          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center">
            <div>
              <div className="flex flex-wrap gap-2">
                <Badge>{subject.board}</Badge>
                <Badge>{subject.classLabel}</Badge>
                <Badge>{subject.code}</Badge>
                <Badge tone="lime">{subject.session}</Badge>
              </div>
              <h1 className="mt-5 max-w-3xl font-serif text-4xl leading-[1.05] tracking-[-0.02em] text-paper md:text-6xl">
                {subject.name}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted md:text-lg">
                {subject.intro}
              </p>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
                {subject.description}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="#start" className={buttonStyles({ size: "lg" })}>
                  Start here
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link href="/exams" className={buttonStyles({ variant: "outline", size: "lg" })}>
                  Exam dates
                </Link>
              </div>
            </div>

            {subject.cover ? (
              <div>
                <div className="relative aspect-[2/1] overflow-hidden rounded-lg border border-line bg-forest">
                  <Image
                    src={subject.cover}
                    alt=""
                    width={1024}
                    height={512}
                    priority
                    sizes="(min-width: 1024px) 440px, 90vw"
                    className="size-full object-cover"
                  />
                </div>
                <p className="label mt-2 text-muted">
                  {subject.classLabel} {subject.name} · CBSE {subject.code}
                </p>
              </div>
            ) : null}
          </div>

          <dl className="mt-9 grid border-y border-line sm:grid-cols-3">
            <div className="py-4 sm:pr-5">
              <dt className="label text-muted">Syllabus</dt>
              <dd className="mt-1 font-serif text-2xl text-paper">
                {subject.chapters > 0 ? `${subject.chapters} chapters` : "Prescribed reader"}
              </dd>
            </div>
            <div className="border-t border-line py-4 sm:border-l sm:border-t-0 sm:px-5">
              <dt className="label text-muted">Marks</dt>
              <dd className="mt-1 font-serif text-2xl text-paper">{subject.marks}</dd>
            </div>
            <div className="border-t border-line py-4 sm:border-l sm:border-t-0 sm:px-5">
              <dt className="label text-muted">Board exam</dt>
              <dd className="mt-1 font-serif text-2xl text-paper">{subject.examDate}</dd>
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
        description="Read the syllabus from the board, open the textbook, then find a previous paper. The order matters more than the hours."
      >
        <div className="grid gap-8 lg:grid-cols-2">
          <ol className="border-y border-line">
            {subject.startHere.map((item, index) => (
              <li
                key={item.href}
                className="grid grid-cols-[2.5rem_1fr] gap-4 border-t border-line py-5 first:border-t-0"
              >
                <span className="font-serif text-2xl leading-none text-line">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <p className="label text-muted">{item.kind}</p>
                  <h3 className="mt-1 font-serif text-xl leading-snug text-paper">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{item.description}</p>
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-lime hover:text-paper"
                  >
                    Open source
                    <ArrowRight className="size-3.5" aria-hidden />
                  </a>
                </div>
              </li>
            ))}
          </ol>
          <div className="rounded-lg border border-line bg-card/60 p-6">
            <p className="label text-muted">Why this subject</p>
            <p className="mt-3 font-serif text-2xl leading-snug text-paper">{subject.name}</p>
            <p className="mt-3 text-sm leading-relaxed text-muted">{subject.intro}</p>
            <p className="label mt-6 text-muted">Exam</p>
            <p className="mt-2 text-sm text-paper">{subject.examDate}</p>
            <p className="text-sm text-muted">{subject.examTime}</p>
          </div>
        </div>
      </PageSection>

      <PageSection
        id="course"
        eyebrow="02 · Course structure"
        title="What the syllabus contains."
        description="Units and chapters from the current CBSE scheme. Use the official curriculum index to confirm the final weightage."
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subject.units.map((unit) => (
            <article
              key={unit.name}
              className={cn("rounded-lg border border-line bg-card/50 p-5")}
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-serif text-lg text-paper">{unit.name}</h3>
                {typeof unit.marks === "number" ? (
                  <span className="font-mono text-sm text-lime">{unit.marks} marks</span>
                ) : null}
              </div>
              <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-muted">
                {unit.chapters.map((chapter) => (
                  <li key={chapter}>{chapter}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </PageSection>

      <PageSection
        id="plan"
        eyebrow="03 · Study plan"
        title="How to work through it."
        description="A short routine you can repeat every week. Print it and tick the steps you actually finished."
      >
        <div className="grid gap-6 md:grid-cols-2">
          <ol className="border-y border-line">
            {subject.studyPlan.map((step, index) => (
              <li key={step.title} className="grid grid-cols-[2.5rem_1fr] gap-4 border-t border-line py-5 first:border-t-0">
                <span className="font-serif text-2xl leading-none text-line">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="font-serif text-lg text-paper">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="rounded-lg border border-line bg-card/60 p-6">
            <p className="label text-muted">Answer checklist</p>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted">
              {subject.checklist.map((line) => (
                <li key={line} className="flex gap-2">
                  <span aria-hidden className="text-lime">·</span>
                  {line}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </PageSection>

      <PageSection
        id="resources"
        eyebrow="04 · Resources"
        title="Videos and notes worth opening."
        description="Every link was checked on the date above. Available means the destination is a real index or search page, not a specific file."
      >
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <p className="label mb-2 text-muted">Videos</p>
            <SourceList items={subject.learnLinks} />
          </div>
          <div>
            <p className="label mb-2 text-muted">Notes and books</p>
            <SourceList items={[...subject.notesLinks, ...subject.practiceLinks]} />
          </div>
        </div>
      </PageSection>

      <PageSection
        id="papers"
        eyebrow="05 · Papers"
        title="Previous papers with schemes."
        description="Solve a paper before reading its marking scheme. The scheme tells you where the marks actually go."
      >
        <div>
          {subject.papers.map((item) => (
            <PaperRow key={item.label} item={item} />
          ))}
        </div>
      </PageSection>

      <PageSection
        id="exam"
        eyebrow="06 · Exam prep"
        title="Before the paper."
        description="Confirm the scheme, check the date sheet, and keep the final revision short."
      >
        <SourceList items={[...subject.examLinks, ...subject.updates]} />
      </PageSection>
    </>
  );
}
