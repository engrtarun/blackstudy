import "server-only";

/**
 * Conservative external-link checker for /admin/seo.
 *
 * Two rules matter more than coverage:
 *
 * 1. Never fetch an address that could reach a private network. The checks are
 *    host-level (loopback, RFC1918, link-local, IPv6 ULA, single-label hosts,
 *    credentials, unusual ports) and are re-applied to every redirect target.
 * 2. Only mark a link `unavailable` when the server gives a definitive answer
 *    (404/410). An auth wall, a 5xx, a timeout or a bot block is "inconclusive",
 *    not proof that the document is gone, so the previous status is kept.
 *
 * Workers fetch happens on Cloudflare's egress, not inside the user's network,
 * but the guards still matter for local `next dev` and for a future scheduled
 * runner on another host.
 */

export type LinkCheckStatus = "working" | "redirected" | "unavailable";

export type LinkCheckOutcome =
  | {
      conclusive: true;
      status: LinkCheckStatus;
      httpStatus: number;
      finalUrl: string;
      redirects: number;
    }
  | { conclusive: false; reason: string };

const MAX_URL_LENGTH = 2048;
const MAX_REDIRECTS = 4;
const CHECK_TIMEOUT_MS = 6_000;

const USER_AGENT =
  "BlackStudyLinkCheck/1.0 (+https://blackstudy.pages.dev; link health check)";

const BLOCKED_HOST_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".home",
  ".lan",
  ".test",
  ".invalid",
  ".example",
  ".onion",
] as const;

const REDIRECT_STATUS = new Set([301, 302, 303, 307, 308]);

/**
 * Host used for per-run throttling, or null when the URL is not safe to fetch.
 * This is deliberately strict; a rejected URL is left for a human to edit.
 */
export function safeLinkHost(raw: string): string | null {
  const url = parseSafeUrl(raw);
  return url ? url.hostname.toLowerCase().replace(/\.$/, "") : null;
}

export async function checkExternalLink(
  raw: string,
  timeoutMs = CHECK_TIMEOUT_MS,
): Promise<LinkCheckOutcome> {
  let current = parseSafeUrl(raw);
  if (!current) return { conclusive: false, reason: "Blocked or invalid URL" };

  const signal = AbortSignal.timeout(timeoutMs);
  let redirects = 0;

  for (;;) {
    let response: Response;
    try {
      response = await fetch(current.toString(), {
        method: "GET",
        redirect: "manual",
        signal,
        headers: {
          "user-agent": USER_AGENT,
          accept: "*/*",
          // Ask for headers plus a token body. Servers that ignore Range still
          // stop sending once the body is cancelled below.
          range: "bytes=0-2048",
        },
      });
    } catch (error) {
      const name =
        typeof error === "object" && error !== null && "name" in error
          ? String((error as { name: unknown }).name)
          : "";
      return {
        conclusive: false,
        reason: name === "TimeoutError" ? "Timed out" : "Network error",
      };
    }

    // Headers are all this checker needs. Cancel immediately so a large PDF or
    // video cannot become an accidental download.
    try {
      await response.body?.cancel();
    } catch {
      // A locked or already-closed body is not a check failure.
    }

    if (REDIRECT_STATUS.has(response.status)) {
      const location = response.headers.get("location");
      if (!location) {
        return { conclusive: false, reason: `HTTP ${response.status} without Location` };
      }
      if (redirects >= MAX_REDIRECTS) {
        return { conclusive: false, reason: "Too many redirects" };
      }

      let next: URL;
      try {
        next = new URL(location, current);
      } catch {
        return { conclusive: false, reason: "Invalid redirect target" };
      }

      const safeNext = parseSafeUrl(next.toString());
      if (!safeNext) {
        return { conclusive: false, reason: "Redirect blocked by URL safety rules" };
      }

      current = safeNext;
      redirects += 1;
      continue;
    }

    if (response.status >= 200 && response.status < 400) {
      return {
        conclusive: true,
        status: redirects > 0 ? "redirected" : "working",
        httpStatus: response.status,
        finalUrl: current.toString(),
        redirects,
      };
    }

    if (response.status === 404 || response.status === 410) {
      return {
        conclusive: true,
        status: "unavailable",
        httpStatus: response.status,
        finalUrl: current.toString(),
        redirects,
      };
    }

    // 401/403/405/429 are usually a bot wall, and 5xx is transient. Neither is
    // proof of a dead document.
    return { conclusive: false, reason: `HTTP ${response.status}` };
  }
}

function parseSafeUrl(raw: string): URL | null {
  const value = raw.trim();
  if (!value || value.length > MAX_URL_LENGTH) return null;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (url.port && url.port !== "80" && url.port !== "443") return null;

  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!host) return null;
  if (host === "localhost" || host.endsWith(".localhost")) return null;

  // A public host has a dot; a bare single label is an intranet name.
  const isIpLiteral = host.includes(":");
  if (!isIpLiteral && !host.includes(".")) return null;

  if (BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) return null;

  if (isPrivateIpv4(host) || isPrivateIpv6(host)) return null;

  return url;
}

function isPrivateIpv4(host: string): boolean {
  // `new URL()` normalises decimal/hex/octal IPv4 forms to dotted quad, so a
  // plain four-octet parse is enough here.
  const parts = host.split(".");
  if (parts.length !== 4) return false;

  const octets = parts.map((part) => Number(part));
  if (octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) {
    return false;
  }

  const [a, b, c] = octets;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113) ||
    a >= 224
  );
}

function isPrivateIpv6(host: string): boolean {
  const value = host.replace(/^\[/, "").replace(/\]$/, "").split("%")[0].toLowerCase();
  if (!value.includes(":")) return false;

  return (
    // `::` covers unspecified, loopback (`::1`), IPv4-mapped
    // (`::ffff:127.0.0.1`) and IPv4-compatible forms such as `::7f00:1`.
    // No public unicast address starts with `::`.
    value.startsWith("::") ||
    value.startsWith("fc") || // unique local fc00::/7
    value.startsWith("fd") ||
    /^fe[89ab]/.test(value) || // link-local fe80::/10
    value.startsWith("ff") || // multicast
    value.startsWith("64:ff9b:") || // NAT64 embeds an IPv4 destination
    value.startsWith("2002:") || // 6to4 embeds an IPv4 destination
    value.startsWith("100:") || // discard-only 100::/64
    value.startsWith("2001:db8") // documentation
  );
}
