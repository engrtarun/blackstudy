import type { Metadata } from "next";
import { LibraryScreen } from "@/components/library-screen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Library",
  description: "Every note, paper, video, and reference in the catalog, with semester and subject filters.",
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
      eyebrow="Catalog: all material"
      title="The library"
      description="Everything published in the catalog. Filter by semester or subject, or search titles, descriptions, chapters, tags, and subject names."
      searchParams={searchParams}
    />
  );
}
