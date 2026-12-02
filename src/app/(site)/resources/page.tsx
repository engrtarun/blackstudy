import type { Metadata } from "next";
import { LibraryScreen } from "@/components/library-screen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "References",
  description: "Textbooks, documentation, and open courseware that stay useful past one exam.",
  alternates: { canonical: "/resources" },
};

export default function ResourcesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <LibraryScreen
      basePath="/resources"
      kind="resource"
      eyebrow="Catalog: References"
      title="References"
      description="Free books, official documentation, and open courseware. The material you keep open in a second tab."
      searchParams={searchParams}
    />
  );
}
