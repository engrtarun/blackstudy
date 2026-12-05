import type { Metadata } from "next";
import { LibraryScreen } from "@/components/library-screen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Videos",
  description: "Lecture series and single videos for BCA subjects, with the chapters each one covers.",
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
      eyebrow="Videos"
      title="Videos"
      description="Lecture series and single videos. Each one says which chapters it covers and why it is worth your time."
      searchParams={searchParams}
    />
  );
}
