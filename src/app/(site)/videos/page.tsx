import type { Metadata } from "next";
import { LibraryScreen } from "@/components/library-screen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Videos",
  description: "Lecture series and single videos that explain the unit without wasting an hour.",
  alternates: { canonical: "/videos" },
};

export default function VideosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <LibraryScreen
      basePath="/videos"
      kind="video"
      eyebrow="Catalog: Videos"
      title="Videos"
      description="Lectures worth the watch, with a note on why each one earns the time and which chapters it covers."
      searchParams={searchParams}
    />
  );
}
