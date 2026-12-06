import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getSubjectsWithCounts } from "@/db/queries";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Eyebrow } from "@/components/ui/section";
import { CBSE_CLASS10_SUBJECT_ROUTES, CBSE_SUBJECT_ROUTES } from "@/lib/cbse-routes";
import { programmeSlug } from "@/lib/courses";
import {
  breadcrumbJsonLd,
  collectionPageJsonLd,
  courseJsonLd,
  jsonLdGraph,
  webPageJsonLd,
} from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { plural } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Subjects",
  description:
    "Every subject in the catalog, grouped by programme and semester: BCA, CBSE Class 10 & 12, and other university courses.",
  path: "/subjects",
  ogEyebrow: "SUBJECT DIRECTORY",
});

export default async function SubjectsPage() {
  const subjects = await getSubjectsWithCounts();
  const programmes = [...new Set(subjects.map((subject) => subject.programme))].sort((a, b) =>
    a.localeCompare(b),
  );

  const jsonLd = jsonLdGraph([
    webPageJsonLd({
      name: "All subjects",
      description: "Every subject in the BlackStudy catalog, grouped by programme and semester.",
      path: "/subjects",
    }),
    collectionPageJsonLd({
      name: "All subjects",
      description: "Subject directory across every programme in the catalog.",
      path: "/subjects",
      items: [
        ...subjects.map((subject) => ({
          name: `${subject.name} (${subject.code})`,
          path: `/subjects/${subject.slug}`,
          description: `${subject.programme}, semester ${subject.semester}`,
        })),
        ...CBSE_SUBJECT_ROUTES.map((subject) => ({
          name: `${subject.name} (${subject.code})`,
          path: `/cbse/class-12/${subject.slug}`,
          description: "CBSE Class 12",
        })),
        ...CBSE_CLASS10_SUBJECT_ROUTES.map((subject) => ({
          name: `${subject.name} (${subject.code})`,
          path: `/cbse/class-10/${subject.slug}`,
          description: "CBSE Class 10",
        })),
      ],
    }),
    ...subjects.slice(0, 12).map((subject) =>
      courseJsonLd({
        name: `${subject.name} (${subject.code})`,
        description: subject.description,
        path: `/subjects/${subject.slug}`,
        courseCode: subject.code,
        providerName: subject.university ?? subject.programme,
        educationalLevel: `${subject.programme} Semester ${subject.semester}`,
      }),
    ),
    breadcrumbJsonLd([
      { name: "BlackStudy", path: "/" },
      { name: "Subjects", path: "/subjects" },
    ]),
  ]);

  return (
    <>
      <JsonLd data={jsonLd} />
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Breadcrumbs
            items={[{ name: "BlackStudy", href: "/" }, { name: "Subjects" }]}
            className="mb-5"
          />
          <Eyebrow>Subjects</Eyebrow>
          <h1 className="mt-4 font-serif text-4xl tracking-[-0.02em] text-paper md:text-6xl">
            All subjects, semester by semester.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Each subject page holds its notes, papers, videos and books. Open one and you
            are done searching.
          </p>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl space-y-14">
          {programmes.map((programme) => {
            const programmeSubjects = subjects.filter((subject) => subject.programme === programme);
            const semesters = [...new Set(programmeSubjects.map((subject) => subject.semester))].sort(
              (a, b) => a - b,
            );
            return (
              <div key={programme}>
                <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line pb-3">
                  <h2 className="font-serif text-2xl text-paper">{programme}</h2>
                  <Link
                    href={`/courses/${programmeSlug(programme)}`}
                    className="label inline-flex min-h-8 items-center gap-1.5 text-muted hover:text-lime"
                  >
                    Course page
                    <ArrowUpRight className="size-3" aria-hidden />
                  </Link>
                </div>

                <div className="mt-8 space-y-10">
                  {semesters.map((semester) => {
                    const items = programmeSubjects.filter((subject) => subject.semester === semester);
                    return (
                      <div key={semester}>
                        <div className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
                          <h3 className="flex items-baseline gap-3 text-sm text-muted">
                            <span className="font-mono text-lime">
                              {String(semester).padStart(2, "0")}
                            </span>
                            Semester {semester}
                          </h3>
                          <p className="text-sm text-muted">{plural(items.length, "subject")}</p>
                        </div>
                        <ul className="mt-4 grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
                          {items.map((subject) => (
                            <li key={subject.id} className="bg-ink">
                              <Link
                                href={`/subjects/${subject.slug}`}
                                className="group flex h-full flex-col p-5 transition-colors hover:bg-card"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="label text-paper/70">{subject.code}</span>
                                  <ArrowUpRight
                                    className="size-3.5 text-line transition-colors group-hover:text-lime"
                                    aria-hidden
                                  />
                                </div>
                                <h4 className="mt-3 font-serif text-xl leading-snug text-paper group-hover:text-lime">
                                  {subject.name}
                                </h4>
                                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">
                                  {subject.description}
                                </p>
                                <p className="mt-4 text-sm text-muted">
                                  {plural(subject.resourceCount, "item")}
                                </p>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="border-t border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
            <h2 className="flex items-baseline gap-3 font-serif text-2xl text-paper">
              <span className="font-mono text-sm text-lime">10</span>
              Class 10 · CBSE
            </h2>
            <div className="flex items-center gap-4">
              <p className="text-sm text-muted">3 subjects</p>
              <Link
                href="/courses/class-10-cbse"
                className="label inline-flex min-h-8 items-center gap-1.5 text-muted hover:text-lime"
              >
                Course page
                <ArrowUpRight className="size-3" aria-hidden />
              </Link>
            </div>
          </div>

          <div className="mt-8 grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
            <Link
              href="/cbse/class-10/maths"
              className="group bg-ink p-5 transition-colors hover:bg-card"
            >
              <div className="flex items-center justify-between">
                <span className="label text-muted">041 · Mathematics</span>
                <ArrowUpRight
                  className="size-3.5 text-line transition-colors group-hover:text-lime"
                  aria-hidden
                />
              </div>
              <h3 className="mt-2 font-serif text-xl leading-snug text-paper transition-colors group-hover:text-lime">
                Mathematics
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Number systems, algebra, geometry and trigonometry, with a study plan and board papers.
              </p>
              <p className="mt-4 text-sm text-muted">Class 10 CBSE · 2026–27</p>
            </Link>

            <Link
              href="/cbse/class-10/hindi"
              className="group bg-ink p-5 transition-colors hover:bg-card"
            >
              <div className="flex items-center justify-between">
                <span className="label text-muted">052 · Hindi</span>
                <ArrowUpRight
                  className="size-3.5 text-line transition-colors group-hover:text-lime"
                  aria-hidden
                />
              </div>
              <h3 className="mt-2 font-serif text-xl leading-snug text-paper transition-colors group-hover:text-lime">
                Hindi
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Prose, poetry, grammar and composition, with summaries, word lists and practice papers.
              </p>
              <p className="mt-4 text-sm text-muted">Class 10 CBSE · 2026–27</p>
            </Link>

            <Link
              href="/cbse/class-10/english"
              className="group bg-ink p-5 transition-colors hover:bg-card"
            >
              <div className="flex items-center justify-between">
                <span className="label text-muted">184 · English</span>
                <ArrowUpRight
                  className="size-3.5 text-line transition-colors group-hover:text-lime"
                  aria-hidden
                />
              </div>
              <h3 className="mt-2 font-serif text-xl leading-snug text-paper transition-colors group-hover:text-lime">
                English
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Reading, grammar, writing and literature, with a daily routine and board papers.
              </p>
              <p className="mt-4 text-sm text-muted">Class 10 CBSE · 2026–27</p>
            </Link>
          </div>
        </div>
      </section>

      <section className="border-t border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
            <h2 className="flex items-baseline gap-3 font-serif text-2xl text-paper">
              <span className="font-mono text-sm text-lime">12</span>
              Class 12 · CBSE
            </h2>
            <div className="flex items-center gap-4">
              <p className="text-sm text-muted">{plural(CBSE_SUBJECT_ROUTES.length, "subject")}</p>
              <Link
                href="/courses/class-12-cbse"
                className="label inline-flex min-h-8 items-center gap-1.5 text-muted hover:text-lime"
              >
                Course page
                <ArrowUpRight className="size-3" aria-hidden />
              </Link>
            </div>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <Link
              href="/cbse/class-12/maths"
              className="group overflow-hidden rounded-lg border border-line bg-ink transition-colors hover:border-lime/50"
            >
              <div className="relative aspect-[2/1] w-full overflow-hidden border-b border-line bg-forest">
                <Image
                  src="/subjects/class-12-maths.jpg"
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 360px, (min-width: 640px) 45vw, 90vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                />
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between">
                  <span className="label text-muted">041 · Mathematics</span>
                  <ArrowUpRight
                    className="size-3.5 text-line transition-colors group-hover:text-lime"
                    aria-hidden
                  />
                </div>
                <h3 className="mt-2 font-serif text-xl leading-snug text-paper transition-colors group-hover:text-lime">
                  Mathematics
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Syllabus, videos, notes and 5 years of papers with answer keys.
                </p>
                <p className="mt-4 text-sm text-muted">CBSE Class 12 · 2026–27</p>
              </div>
            </Link>

            <Link
              href="/cbse/class-12/biology"
              className="group overflow-hidden rounded-lg border border-line bg-ink transition-colors hover:border-lime/50"
            >
              <div className="relative aspect-[2/1] w-full overflow-hidden border-b border-line bg-forest">
                <Image
                  src="/subjects/class-12-biology.jpg"
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 360px, (min-width: 640px) 45vw, 90vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                />
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between">
                  <span className="label text-muted">044 · Biology</span>
                  <ArrowUpRight
                    className="size-3.5 text-line transition-colors group-hover:text-lime"
                    aria-hidden
                  />
                </div>
                <h3 className="mt-2 font-serif text-xl leading-snug text-paper transition-colors group-hover:text-lime">
                  Biology
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Syllabus, videos, notes and 5 years of papers with answer keys.
                </p>
                <p className="mt-4 text-sm text-muted">CBSE Class 12 · 2026–27</p>
              </div>
            </Link>

            <Link
              href="/cbse/class-12/chemistry"
              className="group overflow-hidden rounded-lg border border-line bg-ink transition-colors hover:border-lime/50"
            >
              <div className="relative aspect-[2/1] w-full overflow-hidden border-b border-line bg-forest">
                <Image
                  src="/subjects/class-12-chemistry.jpg"
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 360px, (min-width: 640px) 45vw, 90vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                />
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between">
                  <span className="label text-muted">043 · Chemistry</span>
                  <ArrowUpRight
                    className="size-3.5 text-line transition-colors group-hover:text-lime"
                    aria-hidden
                  />
                </div>
                <h3 className="mt-2 font-serif text-xl leading-snug text-paper transition-colors group-hover:text-lime">
                  Chemistry
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Syllabus, videos, notes and 5 years of papers with answer keys.
                </p>
                <p className="mt-4 text-sm text-muted">CBSE Class 12 · 2026–27</p>
              </div>
            </Link>

            <Link
              href="/cbse/class-12/physics"
              className="group overflow-hidden rounded-lg border border-line bg-ink transition-colors hover:border-lime/50"
            >
              <div className="relative aspect-[2/1] w-full overflow-hidden border-b border-line bg-forest">
                <Image
                  src="/subjects/class-12-physics.jpg"
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 360px, (min-width: 640px) 45vw, 90vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                />
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between">
                  <span className="label text-muted">042 · Physics</span>
                  <ArrowUpRight
                    className="size-3.5 text-line transition-colors group-hover:text-lime"
                    aria-hidden
                  />
                </div>
                <h3 className="mt-2 font-serif text-xl leading-snug text-paper transition-colors group-hover:text-lime">
                  Physics
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Syllabus, videos, notes and 5 years of papers with answer keys.
                </p>
                <p className="mt-4 text-sm text-muted">CBSE Class 12 · 2026–27</p>
              </div>
            </Link>

            <Link
              href="/cbse/class-12/fine-arts"
              className="group overflow-hidden rounded-lg border border-line bg-ink transition-colors hover:border-lime/50"
            >
              <div className="relative aspect-[2/1] w-full overflow-hidden border-b border-line bg-forest">
                <Image
                  src="/subjects/class-12-fine-arts.jpg"
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 360px, (min-width: 640px) 45vw, 90vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                />
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between">
                  <span className="label text-muted">049–052 · Fine Arts</span>
                  <ArrowUpRight
                    className="size-3.5 text-line transition-colors group-hover:text-lime"
                    aria-hidden
                  />
                </div>
                <h3 className="mt-2 font-serif text-xl leading-snug text-paper transition-colors group-hover:text-lime">
                  Fine Arts
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Syllabus, full revision, the 2026 paper with answers and the date sheet.
                </p>
                <p className="mt-4 text-sm text-muted">CBSE Class 12 · 2026–27</p>
              </div>
            </Link>

            <Link
              href="/cbse/class-12/computer-science"
              className="group overflow-hidden rounded-lg border border-line bg-ink transition-colors hover:border-lime/50"
            >
              <div className="relative aspect-[2/1] w-full overflow-hidden border-b border-line bg-forest">
                <Image
                  src="/subjects/class-12-computer-science.jpg"
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 360px, (min-width: 640px) 45vw, 90vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                />
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between">
                  <span className="label text-muted">083 · Computer Science</span>
                  <ArrowUpRight
                    className="size-3.5 text-line transition-colors group-hover:text-lime"
                    aria-hidden
                  />
                </div>
                <h3 className="mt-2 font-serif text-xl leading-snug text-paper transition-colors group-hover:text-lime">
                  Computer Science
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Syllabus, full course, sample papers and board papers with answer keys.
                </p>
                <p className="mt-4 text-sm text-muted">CBSE Class 12 · 2026–27</p>
              </div>
            </Link>

            <Link
              href="/cbse/class-12/english"
              className="group overflow-hidden rounded-lg border border-line bg-ink transition-colors hover:border-lime/50"
            >
              <div className="relative aspect-[2/1] w-full overflow-hidden border-b border-line bg-forest">
                <Image
                  src="/subjects/class-12-english.jpg"
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 360px, (min-width: 640px) 45vw, 90vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                />
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between">
                  <span className="label text-muted">301 · English Core</span>
                  <ArrowUpRight
                    className="size-3.5 text-line transition-colors group-hover:text-lime"
                    aria-hidden
                  />
                </div>
                <h3 className="mt-2 font-serif text-xl leading-snug text-paper transition-colors group-hover:text-lime">
                  English Core
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Flamingo, Vistas, writing skills and board papers with answer keys.
                </p>
                <p className="mt-4 text-sm text-muted">CBSE Class 12 · 2026–27</p>
              </div>
            </Link>
          </div>

          <p className="mt-5 max-w-2xl text-sm leading-relaxed text-muted">
            Maths, Biology, Chemistry, Physics, Fine Arts, Computer Science and English Core are
            open for review. The rest of Class 12 follows after them.
          </p>
        </div>
      </section>
    </>
  );
}
