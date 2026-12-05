import type { Metadata } from "next";
import { LibraryScreen } from "@/components/library-screen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Books and references",
  description: "Free textbooks, official documentation and open courses for BCA subjects.",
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
      eyebrow="Books and references"
      title="Books and references"
      description="Free books, official docs and open courses. The pages you keep open while you study."
      searchParams={searchParams}
    />
  );
}
