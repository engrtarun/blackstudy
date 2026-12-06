import { buildOpenApi } from "@/lib/openapi";
import { siteBase } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

/**
 * /openapi.json — OpenAPI 3.1 for the public API, plus the agent endpoints.
 * Serving it as JSON (not YAML) keeps the route dependency-free.
 */
export async function GET() {
  return new Response(JSON.stringify(buildOpenApi(siteBase()), null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600",
      "access-control-allow-origin": "*",
      "x-content-type-options": "nosniff",
    },
  });
}
