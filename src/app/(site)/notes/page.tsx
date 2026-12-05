import type { Metadata } from "next";
import { LibraryScreen } from "@/components/library-screen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Notes",
  description: "Unit-wise notes for BCA subjects, checked by maintainers.",
  alternates: { canonical: "/notes" },
};

export default function NotesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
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
