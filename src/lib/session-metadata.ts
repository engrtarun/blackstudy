import "server-only";
import { headers } from "next/headers";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getClientIp, hashIp } from "@/lib/security";

export type SessionAuthMethod = "password" | "google" | "signup" | "password_reset";

export type SessionMetadata = {
  authMethod: SessionAuthMethod;
  userAgent: string | null;
  ipHash: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
};

function clean(value: string | null | undefined, maxLength: number): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
}

async function cloudflareGeo() {
  try {
    const { cf } = await getCloudflareContext({ async: true });
    if (!cf) return { country: null, region: null, city: null };
    const values = cf as Record<string, unknown>;
    const read = (key: string, maxLength: number) => {
      const value = values[key];
      return typeof value === "string" ? clean(value, maxLength) : null;
    };
    return {
      country: read("country", 2)?.toUpperCase() ?? null,
      region: read("region", 80),
      city: read("city", 80),
    };
  } catch {
    // `next dev` and non-Cloudflare hosts do not always expose request.cf.
    return { country: null, region: null, city: null };
  }
}

/**
 * Capture the small amount of context needed to show "where you're signed in".
 * We keep a browser label, a salted IP hash and coarse Cloudflare geo - never
 * the raw IP, never precise coordinates.
 */
export async function captureSessionMetadata(
  authMethod: SessionAuthMethod,
): Promise<SessionMetadata> {
  const [requestHeaders, ip, geo] = await Promise.all([
    headers(),
    getClientIp(),
    cloudflareGeo(),
  ]);

  const headerCountry = clean(requestHeaders.get("cf-ipcountry"), 2)?.toUpperCase() ?? null;
  const country =
    headerCountry && headerCountry !== "XX" ? headerCountry : geo.country;
  const ipHash = ip && ip !== "unknown" ? await hashIp(ip).catch(() => null) : null;

  return {
    authMethod,
    userAgent: clean(requestHeaders.get("user-agent"), 320),
    ipHash,
    country: country && country !== "XX" ? country : null,
    region: geo.region,
    city: geo.city,
  };
}
