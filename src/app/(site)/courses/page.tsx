import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, GraduationCap } from "lucide-react";
import { listProgrammeSummaries, listUniversitySummaries } from "@/db/catalog-queries";
import { CBSE_CLASS10_SUBJECT_ROUTES, CBSE_SUBJECT_ROUTES } from "@/lib/cbse-routes";
import { CBSE_PROGRAMME, CLASS10_PROGRAMME } from "@/lib/courses";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Eyebrow } from "@/components/ui/section";
import {
  breadcrumbJsonLd,
  collectionPageJsonLd,
  courseJsonLd,
  jsonLdGraph,
} from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { plural } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "All courses",
  description:
    "Browse BlackStudy by course and university. BCA, Class 12 & Class 10 CBSE, and every other programme in the catalogue, semester by semester.",
  path: "/courses",
  ogEyebrow: "COURSES DIRECTORY",
});

export default async function CoursesPage() {
  const [programmes, universities] = await Promise.all([
    listProgrammeSummaries(),
    listUniversitySummaries(),
  ]);

  const class10Db = programmes.find((item) => item.slug === CLASS10_PROGRAMME.slug);
  const cbse12Card = {
    slug: CBSE_PROGRAMME.slug,
    name: CBSE_PROGRAMME.name,
    subjectCount: CBSE_SUBJECT_ROUTES.length,
    resourceCount: 0,
    universities: ["CBSE"],
    semesters: [12],
    lastUpdated: "2026-12-05",
  };
  const cbse10Card = {
    slug: CLASS10_PROGRAMME.slug,
    name: CLASS10_PROGRAMME.name,
    subjectCount: Math.max(CBSE_CLASS10_SUBJECT_ROUTES.length, class10Db?.subjectCount ?? 0),
    resourceCount: class10Db?.resourceCount ?? 0,
    universities: class10Db && class10Db.universities.length > 0 ? class10Db.universities : ["CBSE"],
    semesters: [10],
    lastUpdated: class10Db?.lastUpdated ?? "2026-12-06",
  };

  const cards = [
    cbse12Card,
    cbse10Card,
    ...programmes.filter(
      (item) => item.slug !== CBSE_PROGRAMME.slug && item.slug !== CLASS10_PROGRAMME.slug,
    ),
  ];
  // Totals follow the displayed cards, so a DB row for the curated programme
  // cannot be counted twice.
  const totalSubjects = cards.reduce((sum, item) => sum + item.subjectCount, 0);
  const totalResources = cards.reduce((sum, item) => sum + item.resourceCount, 0);

  const items = cards.map((programme) => ({
    name: programme.name,
    path: `/courses/${programme.slug}`,
    description: `${programme.subjectCount} subjects · ${programme.universities.length} ${
      programme.universities.length === 1 ? "university/board" : "universities/boards"
    }`,
  }));

  const jsonLd = jsonLdGraph([
    collectionPageJsonLd({
      name: "All courses on BlackStudy",
      description:
        "Course and university directory for the BlackStudy academic library.",
      path: "/courses",
      items,
      about: "Academic programmes",
    }),
    ...cards.map((programme) =>
      courseJsonLd({
        name: programme.name,
        description: `${programme.subjectCount} subjects across ${programme.universities.join(", ") || "open universities"}`,
        path: `/courses/${programme.slug}`,
        providerName: programme.universities[0] ?? "BlackStudy",
        lastModified: programme.lastUpdated || undefined,
      }),
    ),
    breadcrumbJsonLd([
      { name: "BlackStudy", path: "/" },
      { name: "Courses", path: "/courses" },
    ]),
  ]);

  return (
    <>
      <JsonLd data={jsonLd} />

      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Breadcrumbs
            items={[{ name: "BlackStudy", href: "/" }, { name: "Courses" }]}
            className="mb-5"
          />
          <Eyebrow>Courses</Eyebrow>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl tracking-[-0.02em] text-paper md:text-6xl">
            Every course, semester by semester.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            The catalogue is built from real programme and university records, not a
            fixed BCA list. Pick your course, then open the subject that matches your
            syllabus.
          </p>
          <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3 border-t border-line pt-5">
            <p className="text-sm text-muted">
              <span className="font-mono text-paper">{cards.length}</span> courses
            </p>
            <p className="text-sm text-muted">
              <span className="font-mono text-paper">{totalSubjects}</span> subjects
            </p>
            <p className="text-sm text-muted">
              <span className="font-mono text-paper">{totalResources}</span> published items
            </p>
            <p className="text-sm text-muted">
              <span className="font-mono text-paper">{universities.length}</span> universities
            </p>
          </div>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((programme) => (
              <Link
                key={programme.slug}
                href={`/courses/${programme.slug}`}
                className="group flex h-full flex-col bg-ink p-5 transition-colors hover:bg-card md:p-6"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="label text-lime">
                    {programme.slug === CBSE_PROGRAMME.slug
                      ? "CBSE · Class 12"
                      : programme.slug === CLASS10_PROGRAMME.slug
                        ? "CBSE · Class 10"
                        : `${programme.semesters.length} ${
                            programme.semesters.length === 1 ? "semester" : "semesters"
                          }`}
                  </span>
                  <ArrowUpRight
                    className="size-3.5 text-line transition-colors group-hover:text-lime"
                    aria-hidden
                  />
                </div>
                <h2 className="mt-3 font-serif text-2xl leading-snug text-paper group-hover:text-lime">
                  {programme.name}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  {plural(programme.subjectCount, "subject")} ·{" "}
                  {plural(programme.resourceCount, "published item")}
                </p>
                <p className="mt-4 line-clamp-2 text-sm text-muted">
                  {programme.universities.length > 0
                    ? programme.universities.slice(0, 3).join(" · ")
                    : "University mapping is being added."}
                </p>
                <div className="mt-auto flex items-center gap-2 pt-6 text-sm text-muted">
                  <GraduationCap className="size-3.5 text-lime" aria-hidden />
                  Open course
                </div>
              </Link>
            ))}
          </div>

          {universities.length > 0 ? (
            <div className="mt-14 border-t border-line pt-8">
              <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line pb-3">
                <h2 className="font-serif text-2xl text-paper">By university</h2>
                <p className="text-sm text-muted">{plural(universities.length, "university")}</p>
              </div>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {universities.map((university) => (
                  <li
                    key={university.slug}
                    className="rounded-lg border border-line bg-forest/40 p-4"
                  >
                    <p className="font-serif text-lg leading-snug text-paper">
                      {university.name}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {plural(university.programmeCount, "course")} ·{" "}
                      {plural(university.subjectCount, "subject")}
                    </p>
                    <Link
                      href={`/library?university=${encodeURIComponent(university.name)}`}
                      className="mt-3 inline-flex min-h-10 items-center text-sm text-lime underline underline-offset-4"
                    >
                      Browse material
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <p className="mt-10 max-w-2xl text-sm leading-relaxed text-muted">
            Missing your course or university?{" "}
            <Link href="/contribute" className="text-lime underline underline-offset-4">
              Send a link or a syllabus source
            </Link>{" "}
            and a maintainer will check it before it appears.
          </p>
        </div>
      </section>
    </>
  );
}
