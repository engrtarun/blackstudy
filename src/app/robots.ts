import type { MetadataRoute } from "next";
import {
  AI_TRAINING_CRAWLERS,
  PRIVATE_PATHS,
  SEARCH_CRAWLERS,
  siteBase,
  trainingCrawlersAllowed,
} from "@/lib/seo/site";

/**
 * Search access and model-training access are separate decisions.
 *
 * - Search and user-requested fetch bots are allowed on public pages.
 * - Model-training crawlers are disallowed by default. Set
 *   `AI_TRAINING_CRAWLERS=allow` only after the licensing decision is recorded
 *   in docs/CONTENT-POLICY.md.
 * - Every group carries the private-path list, so a crawler-specific group can
 *   never accidentally re-open /admin, /dashboard or /api.
 *
 * robots.txt is not authentication. The private routes check sessions on the
 * server as well.
 */
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const base = siteBase();
  const trainingAllowed = trainingCrawlersAllowed();

  const rules: MetadataRoute.Robots["rules"] = [
    {
      userAgent: [...SEARCH_CRAWLERS],
      allow: "/",
      disallow: [...PRIVATE_PATHS],
    },
    trainingAllowed
      ? {
          userAgent: [...AI_TRAINING_CRAWLERS],
          allow: "/",
          disallow: [...PRIVATE_PATHS],
        }
      : {
          userAgent: [...AI_TRAINING_CRAWLERS],
          disallow: "/",
        },
  ];

  return {
    rules,
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
