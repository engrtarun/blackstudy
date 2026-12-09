/**
 * The public site is served by a Pages proxy in front of the Worker, so the
 * Worker's own `host` header is its `workers.dev` hostname. The proxy forwards
 * the visitor's hostname in a private header; `x-forwarded-host` is only a
 * fallback because Cloudflare overwrites standard forwarding headers.
 */
export function requestPublicHost(request: Pick<Request, "headers">) {
  const forwarded =
    request.headers.get("x-blackstudy-public-host") ??
    request.headers.get("x-forwarded-host");
  const host = forwarded?.split(",")[0]?.trim();
  if (host) return host;
  return request.headers.get("host")?.trim() ?? "";
}

export function isCanonicalOAuthHost(host: string, configuredSiteUrl?: string) {
  if (!host) return false;
  if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) return true;
  if (!configuredSiteUrl) return true;
  try {
    return new URL(configuredSiteUrl).host === host;
  } catch {
    return false;
  }
}
