import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME, siteBase } from "./site";

type JsonLdNode = Record<string, unknown>;

export type BreadcrumbItem = { name: string; path: string };

export type ListItemInput = {
  name: string;
  path: string;
  description?: string;
};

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
      url: `${base}/icon.svg`,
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
