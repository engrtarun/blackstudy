import "server-only";
import { NextResponse } from "next/server";
import { getClientIp, rateLimit } from "@/lib/security";

/**
 * Shared response contract for the public read-only API.
 *
 * Success: { data, meta? }
 * Failure: { error: { code, message, details? } }
 *
 * Public read endpoints are CORS-open on purpose: a student should be able to
 * call them from a bookmarklet or a notebook without a proxy. Writes are not
 * part of v1.
 */

export type ApiMeta = {
  total?: number;
  page?: number;
  pageCount?: number;
  pageSize?: number;
  [key: string]: unknown;
};

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "content-type",
  "x-content-type-options": "nosniff",
} as const;

type CacheOptions = {
  /** Browser cache seconds. Defaults to 60 for listings. */
  maxAge?: number;
  /** Shared cache seconds. Defaults to 300 for listings. */
  sMaxAge?: number;
  noStore?: boolean;
};

export function apiJson(
  data: unknown,
  meta?: ApiMeta,
  options: CacheOptions = {},
): NextResponse {
  const headers: Record<string, string> = { ...CORS_HEADERS };
  if (options.noStore) {
    headers["cache-control"] = "no-store";
  } else {
    const maxAge = options.maxAge ?? 60;
    const sMaxAge = options.sMaxAge ?? 300;
    headers["cache-control"] =
      `public, max-age=${maxAge}, s-maxage=${sMaxAge}, stale-while-revalidate=600`;
  }

  return NextResponse.json(meta ? { data, meta } : { data }, { headers });
}

export function apiError(
  status: number,
  code: string,
  message: string,
  details?: unknown,
  extraHeaders: Record<string, string> = {},
): NextResponse {
  return NextResponse.json(
    { error: { code, message, ...(details === undefined ? {} : { details }) } },
    {
      status,
      headers: {
        ...CORS_HEADERS,
        "cache-control": "no-store",
        ...extraHeaders,
      },
    },
  );
}

export function apiOptions(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * Fixed-window limit shared across Worker instances through D1.
 *
 * Read-only endpoints fail open: a missing salt or a database hiccup must not
 * take the catalogue offline. (Write actions keep using `rateLimit` directly
 * and fail closed.)
 */
export async function apiRateLimit(
  bucket: string,
  limit = 120,
  windowSeconds = 60,
): Promise<NextResponse | null> {
  try {
    const ip = await getClientIp();
    const result = await rateLimit(bucket, ip, limit, windowSeconds);
    if (result.allowed) return null;
    return apiError(
      429,
      "rate_limited",
      "Too many requests. Try again after the retry window.",
      { retryAfterSeconds: result.retryAfterSeconds },
      { "retry-after": String(result.retryAfterSeconds) },
    );
  } catch {
    return null;
  }
}

export function intParam(
  params: URLSearchParams,
  name: string,
  options: { min?: number; max?: number } = {},
): number | undefined {
  const raw = params.get(name);
  if (raw === null || raw.trim() === "") return undefined;
  const value = Number(raw);
  if (!Number.isInteger(value)) return undefined;
  if (options.min !== undefined && value < options.min) return undefined;
  if (options.max !== undefined && value > options.max) return undefined;
  return value;
}

export function stringParam(
  params: URLSearchParams,
  name: string,
  maxLength = 80,
): string | undefined {
  const raw = params.get(name)?.trim();
  if (!raw) return undefined;
  return raw.slice(0, maxLength);
}

export function decodeCursorPage(cursor: string | null): number | undefined {
  if (!cursor) return undefined;
  try {
    const raw = Buffer.from(cursor, "base64url").toString("utf8");
    const parsed = Number(raw);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 10_000) {
      return parsed;
    }
  } catch {
    // Ignore malformed cursor and fall back to page=1.
  }
  return undefined;
}

export function nextCursorFor(page: number, pageCount: number): string | null {
  return page < pageCount ? Buffer.from(String(page + 1)).toString("base64url") : null;
}

export function paginationParams(params: URLSearchParams) {
  const cursorPage = decodeCursorPage(params.get("cursor"));
  const page =
    cursorPage ?? Math.max(1, intParam(params, "page", { min: 1, max: 10_000 }) ?? 1);
  const pageSize = Math.min(
    100,
    Math.max(1, intParam(params, "pageSize", { min: 1, max: 100 }) ?? 20),
  );
  return { page, pageSize };
}
