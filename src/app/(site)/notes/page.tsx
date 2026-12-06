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
    basePath: "/notes",
    title: "Notes",
    description: "Unit-wise notes for college subjects, checked by maintainers and linked to their source.",
    searchParams: await searchParams,
  });
}

export default function NotesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <LibraryScreen
      basePath="/notes"
      kind="note"
      eyebrow="Notes"
      title="Notes"
      description="Unit-wise notes for the topic you are revising today. Each one links to its source."
      searchParams={searchParams}
    />
  );
}
