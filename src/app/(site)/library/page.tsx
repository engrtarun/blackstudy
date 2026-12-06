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
    basePath: "/library",
    title: "Library",
    description:
      "Every note, paper, video and book in the catalog, with semester, subject and course filters.",
    searchParams: await searchParams,
  });
}

export default function LibraryPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <LibraryScreen
      basePath="/library"
      eyebrow="Library"
      title="The library"
      description="Every note, paper, video and book in one list. Filter by course, semester or subject, or search by name."
      searchParams={searchParams}
    />
  );
}
