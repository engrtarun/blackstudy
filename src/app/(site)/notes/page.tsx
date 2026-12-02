import type { Metadata } from "next";
import { LibraryScreen } from "@/components/library-screen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Notes",
  description: "Unit-wise notes and explainers contributed by students and checked by maintainers.",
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
      eyebrow="Catalog: Notes"
      title="Notes"
      description="Explanations written for the unit you are actually revising. Short, specific, and paired with the source."
      searchParams={searchParams}
    />
  );
}
