/**
 * Pure display helpers for a user session. Kept free of `next/headers` and
 * database imports so both Server Components and unit tests can use them.
 */

export type SessionDevice = "desktop" | "mobile" | "tablet";

export type SessionDisplayInput = {
  userAgent: string | null;
  authMethod: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
};

export type SessionDisplay = {
  device: SessionDevice;
  deviceLabel: string;
  authLabel: string;
  locationLabel: string | null;
};

export type SessionDisplayItem = SessionDisplay & {
  id: string;
  createdAt: string;
  lastSeenAt: string | null;
  expiresAt: string;
};

type ParsedUserAgent = {
  browser: string;
  os: string;
  device: SessionDevice;
  label: string;
};

const BOT_PATTERN = /bot|crawler|spider|headless|facebookexternalhit|slurp/i;

export function parseUserAgent(userAgent: string | null): ParsedUserAgent {
  const ua = userAgent?.trim() ?? "";
  if (!ua) {
    return { browser: "Unknown browser", os: "Unknown OS", device: "desktop", label: "Unknown device" };
  }

  if (BOT_PATTERN.test(ua)) {
    return { browser: "Bot", os: "Unknown OS", device: "desktop", label: "Bot or script" };
  }

  const device: SessionDevice = /iPad|Tablet|PlayBook|Silk/i.test(ua)
    ? "tablet"
    : /Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua)
      ? "mobile"
      : "desktop";

  let browser = "Browser";
  if (/Edg(?:e|A|iOS)?\//.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/.test(ua)) browser = "Opera";
  else if (/SamsungBrowser\//.test(ua)) browser = "Samsung Internet";
  else if (/Firefox\/|FxiOS/.test(ua)) browser = "Firefox";
  else if (/CriOS|Chrome\//.test(ua)) browser = "Chrome";
  else if (/Safari\//.test(ua)) browser = "Safari";
  else if (/curl\//i.test(ua)) browser = "curl";
  else if (/python-requests|python-httpx|aiohttp/i.test(ua)) browser = "Python client";

  let os = "Unknown OS";
  if (/Windows/.test(ua)) os = "Windows";
  else if (/Android/.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/.test(ua)) os = "iOS";
  else if (/CrOS/.test(ua)) os = "ChromeOS";
  else if (/Mac OS X|Macintosh/.test(ua)) os = "macOS";
  else if (/Linux/.test(ua)) os = "Linux";

  return {
    browser,
    os,
    device,
    label: os === "Unknown OS" ? browser : `${browser} on ${os}`,
  };
}

export function authMethodLabel(authMethod: string | null): string {
  switch (authMethod) {
    case "password":
      return "Password sign-in";
    case "google":
      return "Google sign-in";
    case "signup":
      return "New account";
    case "password_reset":
      return "Password reset";
    default:
      return "Sign-in method unknown";
  }
}

export function countryName(code: string | null | undefined): string | null {
  const normalised = code?.trim().toUpperCase() ?? "";
  if (!normalised || normalised.length !== 2 || normalised === "XX") return null;
  if (normalised === "T1") return "Tor network";
  try {
    const names = new Intl.DisplayNames(["en"], { type: "region" });
    return names.of(normalised) ?? normalised;
  } catch {
    return normalised;
  }
}

export function locationLabel(
  city: string | null | undefined,
  region: string | null | undefined,
  country: string | null | undefined,
): string | null {
  const parts: string[] = [];
  const seen = new Set<string>();
  for (const raw of [city, region, countryName(country)]) {
    const value = raw?.trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(value);
  }
  return parts.length > 0 ? parts.join(", ") : null;
}

export function describeSession(input: SessionDisplayInput): SessionDisplay {
  const agent = parseUserAgent(input.userAgent);
  return {
    device: agent.device,
    deviceLabel: agent.label,
    authLabel: authMethodLabel(input.authMethod),
    locationLabel: locationLabel(input.city, input.region, input.country),
  };
}

export function toSessionDisplay(
  input: SessionDisplayInput & {
    id: string;
    createdAt: string;
    lastSeenAt: string | null;
    expiresAt: string;
  },
): SessionDisplayItem {
  return {
    id: input.id,
    ...describeSession(input),
    createdAt: input.createdAt,
    lastSeenAt: input.lastSeenAt,
    expiresAt: input.expiresAt,
  };
}
