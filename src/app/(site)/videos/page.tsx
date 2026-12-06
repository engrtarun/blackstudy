import type { Metadata } from "next";
import { LibraryScreen } from "@/components/library-screen";
import { libraryMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  return libraryMetadata({
    basePath: "/videos",
    title: "Videos",
    description: "Lecture series and single videos, with the chapters each one covers.",
    searchParams: await searchParams,
  });
}

export default function VideosPage({ searchParams }: { searchParams: SearchParams }) {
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
