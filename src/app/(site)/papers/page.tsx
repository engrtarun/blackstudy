import type { Metadata } from "next";
import { LibraryScreen } from "@/components/library-screen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Question papers",
  description: "Previous-year and practice papers, with the university archive linked where possible.",
  alternates: { canonical: "/papers" },
};

export default function PapersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <LibraryScreen
      basePath="/papers"
      kind="paper"
      eyebrow="Catalog: Papers"
      title="Question papers"
      description="Previous-year sets and practice papers. Where the university archive is the source, the link goes there instead of a re-upload."
      searchParams={searchParams}
    />
  );
}
