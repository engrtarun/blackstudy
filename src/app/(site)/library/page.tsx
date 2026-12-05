import type { Metadata } from "next";
import { LibraryScreen } from "@/components/library-screen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Library",
  description:
    "Every note, paper, video and book in the catalog, with semester and subject filters.",
  alternates: { canonical: "/library" },
};

export default function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <LibraryScreen
      basePath="/library"
      eyebrow="Library"
      title="The library"
      description="Every note, paper, video and book in one list. Filter by semester or subject, or search by name."
      searchParams={searchParams}
    />
  );
}
