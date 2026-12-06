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
    basePath: "/papers",
    title: "Question papers",
    description:
      "Previous-year and practice papers, linked to the university archive where possible.",
    searchParams: await searchParams,
  });
}

export default function PapersPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <LibraryScreen
      basePath="/papers"
      kind="paper"
      eyebrow="Question papers"
      title="Question papers"
      description="Previous-year and practice papers. When the university archive has the paper, we link there instead of re-uploading it."
      searchParams={searchParams}
    />
  );
}
