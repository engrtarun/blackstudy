import { getPublicProfileByUsername } from "@/db/article-queries";
import { apiError, apiJson, apiOptions, apiRateLimit } from "@/lib/api/response";
import { publicProfile } from "@/lib/api/serialize";

export const dynamic = "force-dynamic";

type Params = Promise<{ username: string }>;

/**
 * Public creator profile: bio, links, and published articles only.
 * Email, phone, password, sessions and notification choices are not selected
 * by `getPublicProfileByUsername`, so they cannot leak through this route.
 */
export async function GET(_request: Request, context: { params: Params }) {
  const limited = await apiRateLimit("api:v1:profile");
  if (limited) return limited;

  const { username } = await context.params;
  // Must match signup: letters, numbers, underscores and hyphens.
  if (!/^[a-z0-9][a-z0-9_-]{2,29}$/i.test(username)) {
    return apiError(400, "invalid_username", "Usernames are 3-30 letters, numbers, underscores or hyphens.");
  }

  const profile = await getPublicProfileByUsername(username);
  if (!profile) {
    return apiError(404, "not_found", "No public profile with that username.");
  }

  return apiJson(publicProfile(profile), undefined, { maxAge: 120, sMaxAge: 300 });
}

export const OPTIONS = apiOptions;
