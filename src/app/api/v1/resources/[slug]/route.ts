import { getPaperSolutionsForResource } from "@/db/catalog-queries";
import { getResourceBySlug, getResourceRating, getResourceReviews } from "@/db/queries";
import { apiError, apiJson, apiOptions, apiRateLimit } from "@/lib/api/response";
import { publicResource } from "@/lib/api/serialize";
import { absoluteUrl } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function GET(_request: Request, context: { params: Params }) {
  const limited = await apiRateLimit("api:v1:resource");
  if (limited) return limited;

  const { slug } = await context.params;
  const resource = await getResourceBySlug(slug);
  if (!resource) {
    return apiError(404, "not_found", "No published resource with that slug.");
  }

  const [solutions, reviews, rating] = await Promise.all([
    getPaperSolutionsForResource(resource.id),
    getResourceReviews(resource.id),
    getResourceRating(resource.id),
  ]);

  return apiJson({
    ...publicResource(resource),
    links: {
      ...publicResource(resource).links,
      markdown: `/library/${resource.slug}/index.md`,
    },
    solutions: solutions.map((s) => ({
      id: s.id,
      title: s.title,
      solutionType: s.solutionType,
      solutionUrl: absoluteUrl(s.solutionUrl),
      youtubeId: s.youtubeId,
      summary: s.summary,
      examYear: s.examYear,
      verifiedStatus: s.verifiedStatus,
      updatedAt: s.updatedAt,
    })),
    reviews: {
      average: rating.average,
      count: rating.count,
      items: reviews.map((rev) => ({
        id: rev.id,
        name: rev.name,
        username: rev.authorUsername,
        avatarUrl: rev.resolvedAvatarUrl,
        avatarUrlSecondary: rev.resolvedAvatarUrlSecondary,
        verified: rev.authorVerified,
        yellowVerified: rev.authorYellow,
        course: rev.course,
        rating: rev.rating,
        body: rev.body,
        createdAt: rev.createdAt,
      })),
    },
  });
}

export const OPTIONS = apiOptions;
