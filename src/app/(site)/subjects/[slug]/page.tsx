import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getSubjectBySlug } from "@/db/queries";
import { ResourceRow } from "@/components/resource-row";
import { EmptyState } from "@/components/ui/section";
import { buttonStyles } from "@/components/ui/button";
import { plural } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const data = await getSubjectBySlug(slug);
  if (!data) return { title: "Subject not found" };
  return {
    title: `${data.subject.name} (${data.subject.code})`,
    description: data.subject.description.slice(0, 155),
    alternates: { canonical: `/subjects/${data.subject.slug}` },
  };
}

export default async function SubjectPage({ params }: { params: Params }) {
  const { slug } = await params;
  const data = await getSubjectBySlug(slug);
  if (!data) notFound();
  const { subject, resources } = data;

  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Link href="/subjects" className="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted hover:text-paper">
            <ArrowLeft className="size-3" aria-hidden />
            All subjects
          </Link>
          <div className="mt-6 flex flex-wrap gap-2">
            <span className="label rounded-full border border-lime/35 bg-lime/10 px-2.5 py-1 text-lime">
              {subject.code}
            </span>
            <span className="rounded-full border border-line px-2.5 py-1 text-sm text-muted">
              Semester {subject.semester}
            </span>
            <span className="rounded-full border border-line px-2.5 py-1 text-sm text-muted">
              {subject.programme}
            </span>
          </div>
          <h1 className="mt-5 max-w-3xl font-serif text-4xl leading-[1.05] tracking-[-0.02em] text-paper md:text-6xl">
            {subject.name}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            {subject.description}
          </p>
          {subject.university ? (
            <p className="mt-5 text-sm text-muted">{subject.university}</p>
          ) : null}
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
            <h2 className="font-serif text-2xl text-paper">Study material</h2>
            <p className="text-sm text-muted">{plural(resources.length, "item")}</p>
          </div>
          {resources.length > 0 ? (
            <div className="border-b border-line">
              {resources.map((resource, index) => (
                <ResourceRow key={resource.id} resource={resource} index={index} />
              ))}
            </div>
          ) : (
            <div className="mt-6">
              <EmptyState
                title="Nothing here yet for this subject"
                description="Have a link that fits? Send it and a maintainer will check it."
                action={
                  <Link href="/contribute" className={buttonStyles({ size: "sm" })}>
                    Share a link
                    <ArrowUpRight className="size-3.5" aria-hidden />
                  </Link>
                }
              />
            </div>
          )}
        </div>
      </section>
    </>
  );
}
