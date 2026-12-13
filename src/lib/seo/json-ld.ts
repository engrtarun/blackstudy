import { FOUNDER } from "@/lib/brand";
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME, siteBase } from "./site";

type JsonLdNode = Record<string, unknown>;

export type BreadcrumbItem = { name: string; path: string };

export type ListItemInput = {
  name: string;
  path: string;
  description?: string;
};

/** ISO 8601 duration (schema.org `duration`), e.g. 15639 -> "PT4H20M39S". */
function isoDuration(totalSeconds: number) {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  const body = `${hours ? `${hours}H` : ""}${minutes ? `${minutes}M` : ""}${rest ? `${rest}S` : ""}`;
  return `PT${body || "0S"}`;
}

export function jsonLdGraph(nodes: JsonLdNode[]) {
  return {
    "@context": "https://schema.org",
    "@graph": nodes,
  };
}

export function websiteJsonLd(): JsonLdNode {
  const base = siteBase();
  return {
    "@type": "WebSite",
    "@id": `${base}/#website`,
    name: SITE_NAME,
    url: `${base}/`,
    description: SITE_DESCRIPTION,
    inLanguage: "en-IN",
    publisher: { "@id": `${base}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${base}/library?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function organizationJsonLd(): JsonLdNode {
  const base = siteBase();
  return {
    "@type": "Organization",
    "@id": `${base}/#organization`,
    name: SITE_NAME,
    url: `${base}/`,
    description: SITE_DESCRIPTION,
    logo: {
      "@type": "ImageObject",
      url: `${base}/creator-mcp/blackstudy-icon-512.png`,
    },
    founder: {
      "@type": "Person",
      name: FOUNDER.name,
      alternateName: FOUNDER.handle,
      jobTitle: FOUNDER.role,
    },
  };
}

export function breadcrumbJsonLd(items: BreadcrumbItem[]): JsonLdNode {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function itemListJsonLd(items: ListItemInput[], name?: string): JsonLdNode {
  return {
    "@type": "ItemList",
    ...(name ? { name } : {}),
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      url: absoluteUrl(item.path),
      ...(item.description ? { description: item.description } : {}),
    })),
  };
}

export function collectionPageJsonLd(input: {
  name: string;
  description: string;
  path: string;
  items: ListItemInput[];
  about?: string;
  lastModified?: string;
}): JsonLdNode {
  const base = siteBase();
  return {
    "@type": "CollectionPage",
    "@id": `${absoluteUrl(input.path)}#page`,
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    isPartOf: { "@id": `${base}/#website` },
    inLanguage: "en-IN",
    ...(input.lastModified ? { dateModified: input.lastModified } : {}),
    ...(input.about ? { about: { "@type": "Thing", name: input.about } } : {}),
    mainEntity: itemListJsonLd(input.items, input.name),
  };
}

export function learningResourceJsonLd(input: {
  id: string;
  slug: string;
  title: string;
  description: string;
  kindLabel: string;
  subjectName: string;
  subjectPath: string;
  semester: number;
  programme?: string;
  university?: string | null;
  updatedAt: string;
  createdAt: string;
  externalUrl?: string | null;
  sourcePublisher?: string | null;
  sourceAuthor?: string | null;
  licence?: string | null;
}): JsonLdNode {
  const url = absoluteUrl(`/library/${input.slug}`);
  return {
    "@type": "LearningResource",
    "@id": `${url}#learning-resource`,
    identifier: input.id,
    name: input.title,
    description: input.description,
    url,
    mainEntityOfPage: url,
    learningResourceType: input.kindLabel,
    educationalLevel: `Semester ${input.semester}${input.programme ? ` · ${input.programme}` : ""}`,
    inLanguage: "en-IN",
    isAccessibleForFree: true,
    dateCreated: input.createdAt,
    dateModified: input.updatedAt,
    about: {
      "@type": "Thing",
      name: input.subjectName,
      url: absoluteUrl(input.subjectPath),
    },
    isPartOf: {
      "@type": "CollectionPage",
      name: input.subjectName,
      url: absoluteUrl(input.subjectPath),
    },
    ...(input.university
      ? { sourceOrganization: { "@type": "Organization", name: input.university } }
      : {}),
    ...(input.sourcePublisher
      ? { publisher: { "@type": "Organization", name: input.sourcePublisher } }
      : {}),
    ...(input.sourceAuthor
      ? { author: { "@type": "Person", name: input.sourceAuthor } }
      : {}),
    ...(input.licence ? { license: input.licence } : {}),
    ...(input.externalUrl ? { sameAs: input.externalUrl } : {}),
  };
}

export function webPageJsonLd(input: {
  name: string;
  description: string;
  path: string;
  lastModified?: string;
  about?: string;
}): JsonLdNode {
  const base = siteBase();
  return {
    "@type": "WebPage",
    "@id": `${absoluteUrl(input.path)}#webpage`,
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    isPartOf: { "@id": `${base}/#website` },
    inLanguage: "en-IN",
    ...(input.lastModified ? { dateModified: input.lastModified } : {}),
    ...(input.about ? { about: { "@type": "Thing", name: input.about } } : {}),
  };
}

/**
 * A curated CBSE subject page. It is described as a learning resource about
 * the CBSE course, not as an official CBSE publication: the page links to the
 * board's own syllabus and papers, and this markup keeps that distinction.
 */
export function curatedSubjectJsonLd(input: {
  slug: string;
  name: string;
  code: string;
  description: string;
  lastReviewed: string;
  programmePath?: string;
  classLevel?: "12" | "10";
}): JsonLdNode {
  const level = input.classLevel ?? "12";
  const path = `/cbse/class-${level}/${input.slug}`;
  const url = absoluteUrl(path);
  const base = siteBase();
  return {
    "@type": "LearningResource",
    "@id": `${url}#learning-resource`,
    name: `CBSE Class ${level} ${input.name}`,
    description: input.description,
    url,
    identifier: input.code,
    learningResourceType: "Course",
    educationalLevel: `Class ${level}`,
    inLanguage: "en-IN",
    isAccessibleForFree: true,
    dateModified: input.lastReviewed,
    about: { "@type": "Thing", name: input.name },
    isPartOf: {
      "@type": "CollectionPage",
      name: `Class ${level} CBSE subjects`,
      url: absoluteUrl(input.programmePath ?? `/courses/class-${level}-cbse`),
    },
    publisher: {
      "@type": "Organization",
      "@id": `${base}/#organization`,
      name: SITE_NAME,
    },
  };
}

export function courseJsonLd(input: {
  name: string;
  description: string;
  path: string;
  courseCode?: string;
  providerName?: string;
  educationalLevel?: string;
  lastModified?: string;
}): JsonLdNode {
  const base = siteBase();
  const url = absoluteUrl(input.path);
  return {
    "@type": "Course",
    "@id": `${url}#course`,
    name: input.name,
    description: input.description,
    url,
    inLanguage: "en-IN",
    isAccessibleForFree: true,
    ...(input.courseCode ? { courseCode: input.courseCode } : {}),
    ...(input.educationalLevel ? { educationalLevel: input.educationalLevel } : {}),
    ...(input.lastModified ? { dateModified: input.lastModified } : {}),
    provider: {
      "@type": "Organization",
      "@id": input.providerName ? undefined : `${base}/#organization`,
      name: input.providerName ?? SITE_NAME,
    },
  };
}

export function videoObjectJsonLd(input: {
  name: string;
  description: string;
  thumbnailUrl: string;
  uploadDate: string;
  path: string;
  contentUrl?: string | null;
  embedUrl?: string | null;
  publisherName?: string | null;
  transcript?: string | null;
  durationSeconds?: number | null;
}): JsonLdNode {
  const base = siteBase();
  const pageUrl = absoluteUrl(input.path);
  return {
    "@type": "VideoObject",
    "@id": `${pageUrl}#video`,
    name: input.name,
    description: input.description,
    thumbnailUrl: input.thumbnailUrl.startsWith("http")
      ? input.thumbnailUrl
      : absoluteUrl(input.thumbnailUrl),
    uploadDate: input.uploadDate,
    mainEntityOfPage: pageUrl,
    inLanguage: "en-IN",
    isAccessibleForFree: true,
    ...(input.durationSeconds && input.durationSeconds > 0
      ? { duration: isoDuration(input.durationSeconds) }
      : {}),
    ...(input.contentUrl ? { contentUrl: input.contentUrl } : {}),
    ...(input.embedUrl ? { embedUrl: input.embedUrl } : {}),
    ...(input.transcript ? { transcript: input.transcript } : {}),
    publisher: {
      "@type": "Organization",
      ...(input.publisherName ? {} : { "@id": `${base}/#organization` }),
      name: input.publisherName ?? SITE_NAME,
    },
  };
}

export function faqPageJsonLd(items: { question: string; answer: string }[]): JsonLdNode {
  return {
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export function articleJsonLd(input: {
  slug: string;
  title: string;
  description: string;
  publishedAt?: string | null;
  updatedAt?: string | null;
  authorName: string;
  authorUsername: string;
  imageUrl?: string | null;
  tags?: string[];
  subjectName?: string | null;
}): JsonLdNode {
  const base = siteBase();
  const url = absoluteUrl(`/articles/${input.slug}`);
  return {
    "@type": "Article",
    "@id": `${url}#article`,
    headline: input.title,
    description: input.description,
    url,
    mainEntityOfPage: url,
    inLanguage: "en-IN",
    isAccessibleForFree: true,
    ...(input.publishedAt ? { datePublished: input.publishedAt } : {}),
    ...(input.updatedAt ? { dateModified: input.updatedAt } : {}),
    ...(input.imageUrl
      ? {
          image: [
            input.imageUrl.startsWith("http")
              ? input.imageUrl
              : absoluteUrl(input.imageUrl),
          ],
        }
      : {}),
    ...(input.tags && input.tags.length > 0 ? { keywords: input.tags.join(", ") } : {}),
    ...(input.subjectName ? { about: { "@type": "Thing", name: input.subjectName } } : {}),
    author: {
      "@type": "Person",
      "@id": `${absoluteUrl(`/u/${input.authorUsername}`)}#person`,
      name: input.authorName,
      url: absoluteUrl(`/u/${input.authorUsername}`),
    },
    publisher: {
      "@type": "Organization",
      "@id": `${base}/#organization`,
      name: SITE_NAME,
    },
  };
}

export function profilePageJsonLd(input: {
  username: string;
  name: string;
  description: string;
  avatarUrl?: string | null;
  sameAs?: string[];
  followerCount?: number;
}): JsonLdNode {
  const profileUrl = absoluteUrl(`/u/${input.username}`);
  const validSameAs = (input.sameAs ?? []).filter(Boolean);
  return {
    "@type": "ProfilePage",
    "@id": `${profileUrl}#profile-page`,
    url: profileUrl,
    mainEntity: {
      "@type": "Person",
      "@id": `${profileUrl}#person`,
      name: input.name,
      alternateName: `@${input.username}`,
      description: input.description,
      url: profileUrl,
      ...(input.avatarUrl
        ? {
            image: input.avatarUrl.startsWith("http")
              ? input.avatarUrl
              : absoluteUrl(input.avatarUrl),
          }
        : {}),
      ...(validSameAs.length > 0 ? { sameAs: validSameAs } : {}),
      ...(typeof input.followerCount === "number"
        ? {
            interactionStatistic: {
              "@type": "InteractionCounter",
              interactionType: "https://schema.org/FollowAction",
              userInteractionCount: input.followerCount,
            },
          }
        : {}),
    },
  };
}
