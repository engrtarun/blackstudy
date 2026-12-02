import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getSubjectsWithCounts } from "@/db/queries";
import { Eyebrow } from "@/components/ui/section";
import { plural } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Subjects",
  description: "Every subject in the catalog, grouped by programme and semester.",
  alternates: { canonical: "/subjects" },
};

export default async function SubjectsPage() {
  const subjects = await getSubjectsWithCounts();
  const semesters = [...new Set(subjects.map((subject) => subject.semester))].sort((a, b) => a - b);

  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Eyebrow>Catalog: subjects</Eyebrow>
          <h1 className="mt-4 font-serif text-4xl tracking-[-0.025em] text-paper md:text-6xl">
            The syllabus, mapped
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted md:text-base">
            Browse by subject instead of by file type. Each page collects the notes, papers, videos,
            and references for one subject.
          </p>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl space-y-14">
          {semesters.map((semester) => {
            const items = subjects.filter((subject) => subject.semester === semester);
            return (
              <div key={semester}>
                <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
                  <h2 className="flex items-baseline gap-3 font-serif text-2xl text-paper">
                    <span className="font-mono text-sm text-lime">
                      {String(semester).padStart(2, "0")}
                    </span>
                    Semester {semester}
                  </h2>
                  <p className="label text-muted/60">{plural(items.length, "subject")}</p>
                </div>
                <ul className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((subject) => (
                    <li key={subject.id} className="bg-ink">
                      <Link
                        href={`/subjects/${subject.slug}`}
                        className="group flex h-full flex-col p-5 transition-colors hover:bg-card"
                      >
                        <div className="flex items-center justify-between">
                          <span className="label text-paper/60">{subject.code}</span>
                          <ArrowUpRight
                            className="size-3.5 text-line transition-colors group-hover:text-lime"
                            aria-hidden
                          />
                        </div>
                        <h3 className="mt-3 font-serif text-xl leading-snug text-paper group-hover:text-lime">
                          {subject.name}
                        </h3>
                        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">
                          {subject.description}
                        </p>
                        <p className="label mt-auto pt-5 text-muted/50">
                          {plural(subject.resourceCount, "resource")}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
