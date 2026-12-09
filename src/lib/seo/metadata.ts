import type { Metadata } from "next";
import { buildHreflangLanguages } from "@/lib/i18n/locales";
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME } from "./site";

export type PageMetadataInput = {
  title: string;
  description?: string;
  /** Site-relative canonical path. */
  path: string;
  type?: "website" | "article" | "profile";
  image?: string;
  /** Intrinsic size of a real image (a page scan), not the default 1200x630 card. */
  imageWidth?: number;
  imageHeight?: number;
  imageAlt?: string;
  ogEyebrow?: string;
  ogCode?: string;
  noindex?: boolean;
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
  keywords?: string[];
  languages?: Record<string, string>;
};

function defaultOgImageUrl(input: PageMetadataInput, description: string): string {
  const sp = new URLSearchParams({
    title: input.title.slice(0, 110),
    subtitle: description.slice(0, 160),
    eyebrow: (input.ogEyebrow ?? SITE_NAME).slice(0, 40),
  });
  if (input.ogCode) {
    sp.set("code", input.ogCode.slice(0, 24));
  }
  return absoluteUrl(`/api/og?${sp.toString()}`);
}

/**
 * One metadata shape for every public page. Titles are unique at the page
 * level; the root layout adds the `· BlackStudy` suffix through its template.
 */
export function pageMetadata(input: PageMetadataInput): Metadata {
  const description = (input.description ?? SITE_DESCRIPTION).slice(0, 200);
  const canonical = absoluteUrl(input.path);
  const resolvedImage = input.image
    ? input.image.startsWith("http")
      ? input.image
      : absoluteUrl(input.image)
    : defaultOgImageUrl(input, description);
  const languages = input.languages ?? buildHreflangLanguages(input.path);

  return {
    title: input.title,
    description,
    alternates: {
      canonical,
      ...(languages
        ? {
            languages: Object.fromEntries(
              Object.entries(languages).map(([k, v]) => [k, absoluteUrl(v)]),
            ),
          }
        : {}),
    },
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
      images: [
        {
          url: resolvedImage,
          width: input.imageWidth ?? 1200,
          height: input.imageHeight ?? 630,
          alt: input.imageAlt ?? input.title,
        },
      ],
      ...(input.publishedTime ? { publishedTime: input.publishedTime } : {}),
      ...(input.modifiedTime ? { modifiedTime: input.modifiedTime } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description,
      images: [resolvedImage],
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
      first(searchParams.unit) ||
      first(searchParams.chapter) ||
      first(searchParams.examYear) ||
      first(searchParams.author) ||
      first(searchParams.mine) ||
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
