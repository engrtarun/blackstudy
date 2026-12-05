import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { DownloadEnv } from "@/lib/video-download";

/**
 * Download config is read the same way the rest of the app reads Cloudflare
 * values: from the request's `env`, not only `process.env`. That matters after
 * deploy, where a dashboard var or `wrangler secret` is the source of truth.
 *
 * `next dev` deliberately uses `process.env` so `.env.local` can exercise
 * local mode even though `wrangler.jsonc` disables it for production.
 */
export async function getDownloadEnv(): Promise<DownloadEnv> {
  if (process.env.NODE_ENV === "development") return process.env;

  try {
    const { env } = await getCloudflareContext({ async: true });
    const merged: DownloadEnv = { ...process.env };

    for (const [key, value] of Object.entries(env)) {
      if (typeof value === "string") merged[key] = value;
    }

    return merged;
  } catch {
    // Plain Node host (VPS, Docker without OpenNext). process.env is correct.
    return process.env;
  }
}
