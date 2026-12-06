import type { Metadata } from "next";
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME } from "./site";

export type PageMetadataInput = {
  title: string;
  description?: string;
  /** Site-relative canonical path. */
  path: string;
  type?: "website" | "article" | "profile";
  image?: string;
  noindex?: boolean;
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
  keywords?: string[];
};

/**
 * One metadata shape for every public page. Titles are unique at the page
 * level; the root layout adds the `· BlackStudy` suffix through its template.
 */
export function pageMetadata(input: PageMetadataInput): Metadata {
  const description = (input.description ?? SITE_DESCRIPTION).slice(0, 200);
  const canonical = absoluteUrl(input.path);
  const image = input.image
    ? input.image.startsWith("http")
      ? input.image
      : absoluteUrl(input.image)
    : undefined;

  return {
    title: input.title,
    description,
    alternates: { canonical },
    keywords: input.keywords,
    robots: input.noindex
      ? { index: false, follow: true, googleBot: { index: false, follow: true } }
      : { index: true, follow: true },
    openGraph: {
      type: input.type ?? "website",
      siteName: SITE_NAME,
      title: input.title,
      description,
      url: canonical,
      locale: "en_IN",
      ...(image ? { images: [{ url: image }] } : {}),
      ...(input.publishedTime ? { publishedTime: input.publishedTime } : {}),
      ...(input.modifiedTime ? { modifiedTime: input.modifiedTime } : {}),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: input.title,
      description,
      ...(image ? { images: [image] } : {}),
    },
    ...(input.authors ? { authors: input.authors.map((name) => ({ name })) } : {}),
  };
}

function first(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export type LibraryMetadataInput = {
  basePath: string;
  title: string;
  description: string;
  searchParams: Record<string, string | string[] | undefined>;
};

/**
 * Filter and sort combinations are useful to a reader but duplicate the base
 * catalogue for a crawler. They stay crawlable (follow) and stop being indexed;
 * plain pagination keeps a self-canonical so deeper pages remain discoverable.
 */
export function libraryMetadata({
  basePath,
  title,
  description,
  searchParams,
}: LibraryMetadataInput): Metadata {
  const filtered = Boolean(
    first(searchParams.q) ||
      first(searchParams.subject) ||
      first(searchParams.semester) ||
      first(searchParams.programme) ||
      first(searchParams.university) ||
      first(searchParams.year) ||
      first(searchParams.academicYear) ||
      first(searchParams.sort),
  );
  const page = Math.max(1, Number(first(searchParams.page)) || 1);
  const path = page > 1 ? `${basePath}?page=${page}` : basePath;

  return pageMetadata({
    title,
    description,
    path,
    noindex: filtered,
  });
}
