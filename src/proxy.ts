import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { NextFetchEvent, NextRequest } from "next/server";

/**
 * First-party page-view counter for the Analytics Engine dataset read by
 * /admin/ops. Only HTML navigations are written: assets, API calls, RSC
 * payloads, prefetches and the admin area never touch the dataset.
 *
 * Blob layout (keep in sync with site-analytics.ts):
 *   1 path · 2 country · 3 device · 4 referrer host · 5 campaign · 6 channel
 *
 * The write is fire-and-forget. A missing binding, a local dev server without
 * the dataset, or any exception must never fail a page render, so everything
 * is swallowed here on purpose.
 */
export const config = {
  matcher: "/((?!_next/|admin(?:/|$)|api/|.*\\..*).*)",
};

const MAX_INDEX = 90;

function deviceOf(userAgent: string): "bot" | "mobile" | "tablet" | "desktop" {
  if (/bot|crawl|spider|slurp|headless|preview|monitor|curl|wget/i.test(userAgent)) return "bot";
  if (/ipad|tablet|playbook|silk|android(?!.*mobile)/i.test(userAgent)) return "tablet";
  if (/mobi|iphone|ipod|android.*mobile|windows phone/i.test(userAgent)) return "mobile";
  return "desktop";
}

function channelOf(referrer: string, medium: string): string {
  // Offline first: a QR code on a poster only shows up through its UTM tags.
  if (/^(outdoor|ooh|print|poster|qr|offline)$/i.test(medium)) return "outdoor";
  if (medium) return "campaign";
  if (!referrer) return "direct";
  if (/google|bing|duckduckgo|yahoo|ecosia|brave|yandex|baidu/i.test(referrer)) return "search";
  if (/instagram|facebook|fb\.|twitter|t\.co|x\.com|linkedin|reddit|whatsapp|telegram|pinterest|threads|youtube/i.test(referrer)) {
    return "social";
  }
  return "referral";
}

export async function proxy(request: NextRequest, event: NextFetchEvent) {
  if (request.method !== "GET") return;

  const accept = request.headers.get("accept") ?? "";
  if (!accept.includes("text/html")) return;
  if (request.headers.get("next-router-prefetch")) return;
  if (request.headers.get("purpose") === "prefetch") return;

  const userAgent = request.headers.get("user-agent") ?? "";
  const device = deviceOf(userAgent);
  if (device === "bot") return;

  const url = request.nextUrl;
  const path = (url.pathname + (url.search ? url.search : "")).slice(0, MAX_INDEX);

  let referrer = "";
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      referrer = new URL(referer).hostname.slice(0, 80);
    } catch {
      referrer = "";
    }
  }

  const source = (url.searchParams.get("utm_source") ?? "").slice(0, 40);
  const medium = (url.searchParams.get("utm_medium") ?? "").slice(0, 24);
  const name = (url.searchParams.get("utm_campaign") ?? "").slice(0, 48);
  const campaign = [source, medium, name].filter(Boolean).join(" / ").slice(0, 96);

  // `request.cf` is not populated in the Node middleware runtime that Next 16
  // uses here, so the country also comes from Cloudflare's own header. The
  // Pages proxy forwards request headers, which is what makes this work on the
  // public pages.dev origin.
  const cf = (request as unknown as { cf?: { country?: string } }).cf;
  const header = (request.headers.get("cf-ipcountry") ?? "").toUpperCase();
  const candidate = (cf?.country ?? (/^[A-Z]{2}$/.test(header) ? header : "")).toUpperCase();
  const country = /^[A-Z]{2}$/.test(candidate) && candidate !== "T1" ? candidate : "XX";
  const channel = channelOf(referrer, medium);

  event.waitUntil(
    (async () => {
      try {
        const { env } = await getCloudflareContext({ async: true });
        const dataset = (env as { ANALYTICS_ENGINE?: AnalyticsEngineDataset }).ANALYTICS_ENGINE;
        if (!dataset) return;
        dataset.writeDataPoint({
          indexes: [path],
          blobs: [path, country, device, referrer, campaign, channel],
          doubles: [1],
        });
      } catch {
        // Analytics must never break the request.
      }
    })(),
  );
}
