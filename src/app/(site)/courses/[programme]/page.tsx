import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, BookOpen, Building2 } from "lucide-react";
import { getProgrammeOverview } from "@/db/catalog-queries";
import {
  CBSE_CLASS10_SUBJECT_ROUTES,
  CBSE_SUBJECT_ROUTES,
  cbseClass10SubjectPath,
  cbseSubjectPath,
} from "@/lib/cbse-routes";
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

type Params = Promise<{ programme: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { programme } = await params;
  if (programme === CBSE_PROGRAMME.slug) {
    return pageMetadata({
      title: "Class 12 CBSE subjects",
      description:
        "CBSE Class 12 Mathematics, Physics, Chemistry, Biology, English Core, Computer Science and Fine Arts: syllabus, notes, papers and exam dates.",
      path: `/courses/${CBSE_PROGRAMME.slug}`,
      ogEyebrow: "CBSE · CLASS 12",
    });
  }
  if (programme === CLASS10_PROGRAMME.slug) {
    return pageMetadata({
      title: "Class 10 CBSE subjects",
      description:
        "CBSE Class 10 Mathematics (041), Hindi Course A (052), and English Language & Literature (184): syllabus, notes, previous-year papers and exam dates.",
      path: `/courses/${CLASS10_PROGRAMME.slug}`,
      ogEyebrow: "CBSE · CLASS 10",
    });
  }
  const overview = await getProgrammeOverview(programme);
  if (!overview) {
    return { title: "Course not found", robots: { index: false, follow: false } };
  }
  return pageMetadata({
    title: `${overview.name} subjects and study material`,
    description: `${overview.name}: ${overview.subjectCount} subjects across ${overview.universities.length} universities/boards, ${overview.resourceCount} published study items.`,
    path: `/courses/${overview.slug}`,
    ogEyebrow: "COURSE DIRECTORY",
  });
}

function CbseCoursePage() {
  const items = CBSE_SUBJECT_ROUTES.map((subject) => ({
    name: subject.name,
    path: cbseSubjectPath(subject.slug),
    description: `CBSE Class 12 ${subject.name} (${subject.code})`,
  }));

  const jsonLd = jsonLdGraph([
    collectionPageJsonLd({
      name: "Class 12 CBSE subjects",
      description:
        "The seven Class 12 CBSE subject pages currently published on BlackStudy.",
      path: `/courses/${CBSE_PROGRAMME.slug}`,
      items,
      about: "CBSE Class 12",
    }),
    courseJsonLd({
      name: "Class 12 CBSE",
      description:
        "CBSE Class 12 board subjects with unit-wise syllabus, revision notes, previous-year papers and official marking schemes.",
      path: `/courses/${CBSE_PROGRAMME.slug}`,
      providerName: "Central Board of Secondary Education (CBSE)",
      educationalLevel: "Class 12",
      lastModified: "2026-12-05",
    }),
    breadcrumbJsonLd([
      { name: "BlackStudy", path: "/" },
      { name: "Courses", path: "/courses" },
      { name: "Class 12 CBSE", path: `/courses/${CBSE_PROGRAMME.slug}` },
    ]),
  ]);

  return (
    <>
      <JsonLd data={jsonLd} />
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Breadcrumbs
            items={[
              { name: "BlackStudy", href: "/" },
              { name: "Courses", href: "/courses" },
              { name: "Class 12 CBSE" },
            ]}
            className="mb-4"
          />
          <Link
            href="/courses"
            className="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted hover:text-paper"
          >
            <ArrowLeft className="size-3" aria-hidden />
            All courses
          </Link>
          <Eyebrow className="mt-6">CBSE · Class 12</Eyebrow>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl tracking-[-0.02em] text-paper md:text-6xl">
            Class 12, one page per subject.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Syllabus, revision material and board papers with answer keys. Every page
            lists its official source and the date it was checked.
          </p>
          <p className="mt-5 text-sm text-muted">
            {plural(CBSE_SUBJECT_ROUTES.length, "subject")} · 2026–27
          </p>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
            {CBSE_SUBJECT_ROUTES.map((subject) => (
              <Link
                key={subject.slug}
                href={cbseSubjectPath(subject.slug)}
                className="group flex h-full flex-col bg-ink p-5 transition-colors hover:bg-card"
              >
                <div className="flex items-center justify-between">
                  <span className="label text-muted">{subject.code}</span>
                  <ArrowUpRight
                    className="size-3.5 text-line transition-colors group-hover:text-lime"
                    aria-hidden
                  />
                </div>
                <h2 className="mt-3 font-serif text-xl leading-snug text-paper group-hover:text-lime">
                  {subject.name}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Syllabus, notes, videos and previous-year papers.
                </p>
                <p className="mt-auto pt-5 text-sm text-muted">2026–27</p>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

async function Class10CoursePage() {
  const overview = await getProgrammeOverview(CLASS10_PROGRAMME.slug);
  const dbSubjects = overview
    ? overview.universityGroups.flatMap((u) => u.semesters.flatMap((s) => s.subjects))
    : [];

  const curatedItems = CBSE_CLASS10_SUBJECT_ROUTES.map((subject) => ({
    name: subject.name,
    path: cbseClass10SubjectPath(subject.slug),
    description: `CBSE Class 10 ${subject.name} (${subject.code})`,
  }));

  const dbItems = dbSubjects.map((subject) => ({
    name: subject.name,
    path: `/subjects/${subject.slug}`,
    description: `${subject.code} · Class 10 · ${subject.university ?? "CBSE"}`,
  }));

  const jsonLd = jsonLdGraph([
    collectionPageJsonLd({
      name: "Class 10 CBSE subjects",
      description: "Class 10 CBSE board subjects and resources published on BlackStudy.",
      path: `/courses/${CLASS10_PROGRAMME.slug}`,
      items: [...curatedItems, ...dbItems],
      about: "CBSE Class 10",
    }),
    courseJsonLd({
      name: "Class 10 CBSE",
      description:
        "CBSE Class 10 Mathematics, Hindi Course A and English Language & Literature with official syllabus, study plan and papers.",
      path: `/courses/${CLASS10_PROGRAMME.slug}`,
      providerName: "Central Board of Secondary Education (CBSE)",
      educationalLevel: "Class 10",
      lastModified: "2026-12-06",
    }),
    breadcrumbJsonLd([
      { name: "BlackStudy", path: "/" },
      { name: "Courses", path: "/courses" },
      { name: "Class 10 CBSE", path: `/courses/${CLASS10_PROGRAMME.slug}` },
    ]),
  ]);

  return (
    <>
      <JsonLd data={jsonLd} />
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Breadcrumbs
            items={[
              { name: "BlackStudy", href: "/" },
              { name: "Courses", href: "/courses" },
              { name: "Class 10 CBSE" },
            ]}
            className="mb-4"
          />
          <Link
            href="/courses"
            className="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted hover:text-paper"
          >
            <ArrowLeft className="size-3" aria-hidden />
            All courses
          </Link>
          <Eyebrow className="mt-6">CBSE · Class 10</Eyebrow>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl tracking-[-0.02em] text-paper md:text-6xl">
            Class 10 CBSE, one hub per subject.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Board syllabus, kya/kaise/kyon study plans, NCERT books and previous-year papers with marking schemes.
          </p>
          <p className="mt-5 text-sm text-muted">
            {plural(CBSE_CLASS10_SUBJECT_ROUTES.length, "curated board guide")}
            {dbSubjects.length > 0 ? ` · ${plural(overview?.resourceCount ?? 0, "catalogue resource")}` : ""} · 2026–27
          </p>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl space-y-12">
          <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
            {CBSE_CLASS10_SUBJECT_ROUTES.map((subject) => (
              <Link
                key={subject.slug}
                href={cbseClass10SubjectPath(subject.slug)}
                className="group flex h-full flex-col bg-ink p-5 transition-colors hover:bg-card"
              >
                <div className="flex items-center justify-between">
                  <span className="label text-muted">{subject.code}</span>
                  <ArrowUpRight
                    className="size-3.5 text-line transition-colors group-hover:text-lime"
                    aria-hidden
                  />
                </div>
                <h2 className="mt-3 font-serif text-xl leading-snug text-paper group-hover:text-lime">
                  {subject.name}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Syllabus, unit weightage, study plan and board papers.
                </p>
                <p className="mt-auto pt-5 text-sm text-muted">2026–27</p>
              </Link>
            ))}
          </div>

          {dbSubjects.length > 0 ? (
            <div>
              <h2 className="border-b border-line pb-3 font-serif text-2xl text-paper">
                Library subject records
              </h2>
              <div className="mt-4 grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
                {dbSubjects.map((subject) => (
                  <Link
                    key={subject.id}
                    href={`/subjects/${subject.slug}`}
                    className="group flex h-full flex-col bg-ink p-4 transition-colors hover:bg-card"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="label text-muted">{subject.code}</span>
                      <ArrowUpRight className="size-3.5 text-line group-hover:text-lime" aria-hidden />
                    </div>
                    <h3 className="mt-2 font-serif text-lg text-paper group-hover:text-lime">
                      {subject.name}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm text-muted">{subject.description}</p>
                    <p className="mt-auto pt-4 text-sm text-muted">
                      {plural(subject.resourceCount, "item")}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </>
  );
}

export default async function CoursePage({ params }: { params: Params }) {
  const { programme } = await params;
  if (programme === CBSE_PROGRAMME.slug) return <CbseCoursePage />;
  if (programme === CLASS10_PROGRAMME.slug) return <Class10CoursePage />;

  const overview = await getProgrammeOverview(programme);
  if (!overview) notFound();

  const allSubjects = overview.universityGroups.flatMap((university) =>
    university.semesters.flatMap((semester) => semester.subjects),
  );
  const items = allSubjects.map((subject) => ({
    name: subject.name,
    path: `/subjects/${subject.slug}`,
    description: `${subject.code} · Semester ${subject.semester}${subject.university ? ` · ${subject.university}` : ""}`,
  }));

  const jsonLd = jsonLdGraph([
    collectionPageJsonLd({
      name: `${overview.name} subjects`,
      description: `${overview.name} course directory: ${overview.subjectCount} subjects across ${overview.universities.length} universities.`,
      path: `/courses/${overview.slug}`,
      items,
      about: overview.name,
      lastModified: overview.lastUpdated || undefined,
    }),
    courseJsonLd({
      name: overview.name,
      description: `${overview.name}: ${overview.subjectCount} subjects across ${overview.universities.join(", ") || "universities"}.`,
      path: `/courses/${overview.slug}`,
      providerName: overview.universities[0] ?? "BlackStudy",
      lastModified: overview.lastUpdated || undefined,
    }),
    breadcrumbJsonLd([
      { name: "BlackStudy", path: "/" },
      { name: "Courses", path: "/courses" },
      { name: overview.name, path: `/courses/${overview.slug}` },
    ]),
  ]);

  return (
    <>
      <JsonLd data={jsonLd} />
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Breadcrumbs
            items={[
              { name: "BlackStudy", href: "/" },
              { name: "Courses", href: "/courses" },
              { name: overview.name },
            ]}
            className="mb-4"
          />
          <Link
            href="/courses"
            className="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted hover:text-paper"
          >
            <ArrowLeft className="size-3" aria-hidden />
            All courses
          </Link>
          <Eyebrow className="mt-6">Course</Eyebrow>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl tracking-[-0.02em] text-paper md:text-6xl">
            {overview.name}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Subjects are grouped by university and semester. Open a subject for its
            notes, papers, videos and books.
          </p>
          <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3 border-t border-line pt-5">
            <p className="text-sm text-muted">
              <span className="font-mono text-paper">{overview.subjectCount}</span> subjects
            </p>
            <p className="text-sm text-muted">
              <span className="font-mono text-paper">{overview.resourceCount}</span> published
              items
            </p>
            <p className="text-sm text-muted">
              <span className="font-mono text-paper">{overview.semesters.length}</span> semesters
            </p>
          </div>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl space-y-14">
          {overview.universityGroups.map((university) => (
            <div key={university.name}>
              <div className="flex items-center gap-2 border-b border-line pb-3">
                <Building2 className="size-4 text-lime" aria-hidden />
                <h2 className="font-serif text-2xl text-paper">{university.name}</h2>
              </div>

              <div className="mt-6 space-y-8">
                {university.semesters.map((semester) => (
                  <div key={semester.semester}>
                    <h3 className="flex items-baseline gap-3 text-sm text-muted">
                      <span className="font-mono text-lime">
                        {String(semester.semester).padStart(2, "0")}
                      </span>
                      Semester {semester.semester}
                    </h3>
                    <div className="mt-3 grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
                      {semester.subjects.map((subject) => (
                        <Link
                          key={subject.id}
                          href={`/subjects/${subject.slug}`}
                          className="group flex h-full flex-col bg-ink p-4 transition-colors hover:bg-card"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="label text-muted">{subject.code}</span>
                            <ArrowUpRight
                              className="size-3.5 text-line transition-colors group-hover:text-lime"
                              aria-hidden
                            />
                          </div>
                          <h4 className="mt-2 font-serif text-lg leading-snug text-paper group-hover:text-lime">
                            {subject.name}
                          </h4>
                          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">
                            {subject.description}
                          </p>
                          <p className="mt-auto pt-4 text-sm text-muted">
                            {plural(subject.resourceCount, "item")}
                          </p>
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-line px-5 py-8 md:px-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm text-muted">
            <BookOpen className="size-4 text-lime" aria-hidden />
            Missing a subject or a paper?
          </p>
          <Link
            href="/contribute"
            className="inline-flex min-h-10 items-center text-sm text-lime underline underline-offset-4"
          >
            Send a source
          </Link>
        </div>
      </section>
    </>
  );
}
