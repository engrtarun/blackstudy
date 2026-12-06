import { getResourceBySlug } from "@/db/queries";
import { apiError, apiJson, apiOptions, apiRateLimit } from "@/lib/api/response";
import { publicResource } from "@/lib/api/serialize";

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

  return apiJson(publicResource(resource));
}

export const OPTIONS = apiOptions;
