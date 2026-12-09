import type { MetadataRoute } from "next";
import {
  getPublicProfileSitemapEntries,
  getPublishedArticleSitemapEntries,
} from "@/db/article-queries";
import { listProgrammeSummaries } from "@/db/catalog-queries";
import { getSitemapEntries } from "@/db/queries";
import {
  CBSE_CLASS10_SUBJECT_ROUTES,
  CBSE_SUBJECT_ROUTES,
  cbseClass10SubjectPath,
  cbseSubjectPath,
} from "@/lib/cbse-routes";
import { CBSE_PROGRAMME, CLASS10_PROGRAMME } from "@/lib/courses";
import { examDocuments } from "@/data/exams";
import { STATIC_SEO_ROUTES, siteBase } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

/** Only emit a date the database actually recorded. */
function validDate(value: string | null | undefined): Date | undefined {
  if (!value) return undefined;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed) : undefined;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteBase();
  const [{ resources, subjects }, articles, profiles, programmes] = await Promise.all([
    getSitemapEntries(),
    getPublishedArticleSitemapEntries(),
    getPublicProfileSitemapEntries(),
    listProgrammeSummaries(),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = STATIC_SEO_ROUTES.map((route) => ({
    url: `${base}${route.path}`,
    lastModified: validDate(route.lastModified),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const programmeRoutes: MetadataRoute.Sitemap = [
    {
      url: `${base}/courses/${CBSE_PROGRAMME.slug}`,
      lastModified: validDate("2026-12-05"),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${base}/courses/${CLASS10_PROGRAMME.slug}`,
      lastModified: validDate("2026-12-06"),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    ...programmes
      .filter(
        (programme) =>
          programme.slug !== CBSE_PROGRAMME.slug &&
          programme.slug !== CLASS10_PROGRAMME.slug,
      )
      .map((programme) => ({
        url: `${base}/courses/${programme.slug}`,
        lastModified: validDate(programme.lastUpdated),
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
  ];

  const cbseRoutes: MetadataRoute.Sitemap = CBSE_SUBJECT_ROUTES.map((subject) => ({
    url: `${base}${cbseSubjectPath(subject.slug)}`,
    lastModified: validDate(subject.lastReviewed),
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const class10Routes: MetadataRoute.Sitemap = CBSE_CLASS10_SUBJECT_ROUTES.map((subject) => ({
    url: `${base}${cbseClass10SubjectPath(subject.slug)}`,
    lastModified: validDate(subject.lastReviewed),
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  // The human-viewable paper gallery: the same scans MCP clients receive, so a
  // link from an AI chat opens something a person can actually read.
  const paperRoutes: MetadataRoute.Sitemap = examDocuments
    .filter(
      (document) =>
        document.previews &&
        (document.kind === "question-paper" || document.kind === "answer-key"),
    )
    .map((document) => ({
      url: `${base}/paper/${document.id}`,
      changeFrequency: "yearly" as const,
      priority: 0.6,
    }));

  return [
    ...staticRoutes,
    ...programmeRoutes,
    ...cbseRoutes,
    ...class10Routes,
    ...paperRoutes,
    ...subjects.map((subject) => ({
      url: `${base}/subjects/${subject.slug}`,
      lastModified: validDate(subject.updatedAt || subject.createdAt),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...resources.map((resource) => ({
      url: `${base}/library/${resource.slug}`,
      lastModified: validDate(resource.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...articles.map((article) => ({
      url: `${base}/articles/${article.slug}`,
      lastModified: validDate(article.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...profiles.map((profile) => ({
      url: `${base}/u/${profile.username}`,
      lastModified: validDate(profile.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
