import type { Metadata } from "next";
import { LibraryScreen } from "@/components/library-screen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Question papers",
  description: "Previous-year and practice papers for BCA, linked to the university archive where possible.",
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
      eyebrow="Question papers"
      title="Question papers"
      description="Previous-year and practice papers. When the university archive has the paper, we link there instead of re-uploading it."
      searchParams={searchParams}
    />
  );
}
