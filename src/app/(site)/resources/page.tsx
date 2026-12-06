import type { Metadata } from "next";
import { LibraryScreen } from "@/components/library-screen";
import { libraryMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  return libraryMetadata({
    basePath: "/resources",
    title: "Books and references",
    description: "Free textbooks, official documentation and open courses for college subjects.",
    searchParams: await searchParams,
  });
}

export default function ResourcesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <LibraryScreen
      basePath="/resources"
      kind="resource"
      eyebrow="Books and references"
      title="Books and references"
      description="Free books, official docs and open courses. The pages you keep open while you study."
      searchParams={searchParams}
    />
  );
}
