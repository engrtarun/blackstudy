import "server-only";
import { desc, gte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { crawlerDailyStats } from "@/db/schema";
import { siteBase } from "./seo/site";

export interface PublishedCrawlerFeed {
  crawlerName: string;
  owner: string;
  purpose: "search" | "ai-search" | "user-fetch" | "training";
  ipFeedUrl: string;
}

/**
 * Official published crawler IP range feeds (#2 Crawler Access Verification).
 * Never trust User-Agent alone on security paths: verify against published CIDRs.
 */
export const OFFICIAL_CRAWLER_FEEDS: PublishedCrawlerFeed[] = [
  {
    crawlerName: "Googlebot",
    owner: "Google",
    purpose: "search",
    ipFeedUrl: "https://developers.google.com/search/apis/ipranges/googlebot.json",
  },
  {
    crawlerName: "Bingbot",
    owner: "Microsoft",
    purpose: "search",
    ipFeedUrl: "https://www.bing.com/toolbox/bingbot.json",
  },
  {
    crawlerName: "OAI-SearchBot",
    owner: "OpenAI",
    purpose: "ai-search",
    ipFeedUrl: "https://openai.com/searchbot.json",
  },
  {
    crawlerName: "ChatGPT-User",
    owner: "OpenAI",
    purpose: "user-fetch",
    ipFeedUrl: "https://openai.com/chatgpt-user.json",
  },
  {
    crawlerName: "GPTBot",
    owner: "OpenAI",
    purpose: "training",
    ipFeedUrl: "https://openai.com/gptbot.json",
  },
  {
    crawlerName: "Claude-SearchBot",
    owner: "Anthropic",
    purpose: "ai-search",
    ipFeedUrl: "https://www.anthropic.com/crawlers/bots.json",
  },
  {
    crawlerName: "PerplexityBot",
    owner: "Perplexity",
    purpose: "ai-search",
    ipFeedUrl: "https://www.perplexity.ai/perplexitybot.json",
  },
  {
    crawlerName: "Perplexity-User",
    owner: "Perplexity",
    purpose: "user-fetch",
    ipFeedUrl: "https://www.perplexity.ai/perplexity-user.json",
  },
];

function parseIpv4Int(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    value = (value << 8) | n;
  }
  return value >>> 0;
}

/** Deterministic IPv4 CIDR check used to validate genuine bot IP ranges. */
export function ipv4InCidr(ip: string, cidr: string): boolean {
  const [netStr, prefixStr] = cidr.split("/");
  const ipNum = parseIpv4Int(ip);
  const netNum = parseIpv4Int(netStr ?? "");
  const prefix = prefixStr !== undefined ? Number(prefixStr) : 32;
  if (ipNum === null || netNum === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    return false;
  }
  if (prefix === 0) return true;
  const mask = (0xffffffff << (32 - prefix)) >>> 0;
  return (ipNum & mask) === (netNum & mask);
}

export function extractPrefixCidrs(payload: unknown): string[] {
  if (!payload || typeof payload !== "object") return [];
  const obj = payload as { prefixes?: Array<{ ipv4Prefix?: string; ipv6Prefix?: string }> };
  if (!Array.isArray(obj.prefixes)) return [];
  return obj.prefixes
    .map((p) => p.ipv4Prefix ?? p.ipv6Prefix)
    .filter((v): v is string => typeof v === "string" && v.length > 0);
}

const AUDIT_ROUTES = [
  { path: "/", expectType: "text/html", crawler: "Googlebot", purpose: "search" },
  { path: "/robots.txt", expectType: "text/plain", crawler: "Googlebot", purpose: "search" },
  { path: "/sitemap.xml", expectType: "xml", crawler: "Bingbot", purpose: "search" },
  { path: "/courses", expectType: "text/html", crawler: "OAI-SearchBot", purpose: "ai-search" },
  { path: "/courses/class-12-cbse", expectType: "text/html", crawler: "OAI-SearchBot", purpose: "ai-search" },
  { path: "/courses/class-10-cbse", expectType: "text/html", crawler: "Claude-SearchBot", purpose: "ai-search" },
  { path: "/llms.txt", expectType: "text/plain", crawler: "Claude-SearchBot", purpose: "ai-search" },
  { path: "/api/v1", expectType: "application/json", crawler: "PerplexityBot", purpose: "ai-search" },
  { path: "/feed.xml", expectType: "xml", crawler: "Perplexity-User", purpose: "user-fetch" },
  { path: "/atom.xml", expectType: "xml", crawler: "Perplexity-User", purpose: "user-fetch" },
] as const;

export interface SelfAuditProbeResult {
  route: string;
  statusCode: number;
  contentType: string | null;
  ok: boolean;
  robotsHeader: string | null;
}

/**
 * Self-audits BlackStudy's public discovery routes to ensure HTTP 200 status,
 * expected MIME type, and absence of WAF challenges or rogue `noindex` headers.
 */
export async function runCrawlerAccessSelfAudit(
  originOverride?: string,
): Promise<{ checkedAt: string; baseUrl: string; results: SelfAuditProbeResult[] }> {
  const baseUrl = (originOverride || siteBase()).replace(/\/+$/, "");
  const now = new Date();
  const checkedAt = now.toISOString();
  const day = checkedAt.slice(0, 10);

  const results: SelfAuditProbeResult[] = await Promise.all(
    AUDIT_ROUTES.map(async (item) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(`${baseUrl}${item.path}`, {
          method: "GET",
          headers: {
            "User-Agent": `BlackStudySelfAudit/1.0 (${item.crawler})`,
            Accept: "*/*",
          },
          signal: controller.signal,
          redirect: "manual",
        });
        const contentType = res.headers.get("content-type");
        const robotsHeader = res.headers.get("x-robots-tag");
        const ok =
          res.status === 200 &&
          (!contentType || contentType.toLowerCase().includes(item.expectType));
        return {
          route: item.path,
          statusCode: res.status,
          contentType,
          ok,
          robotsHeader,
        };
      } catch {
        return {
          route: item.path,
          statusCode: 0,
          contentType: null,
          ok: false,
          robotsHeader: null,
        };
      } finally {
        clearTimeout(timer);
      }
    }),
  );

  // Persist aggregate audit outcomes in D1 for /admin/seo monitoring.
  try {
    const db = await getDb();
    for (let i = 0; i < AUDIT_ROUTES.length; i += 1) {
      const spec = AUDIT_ROUTES[i];
      const probe = results[i];
      await db
        .insert(crawlerDailyStats)
        .values({
          day,
          crawlerName: spec.crawler,
          purpose: spec.purpose,
          route: spec.path,
          statusCode: probe.statusCode,
          verifiedByIp: false,
          hits: 1,
          lastCheckedAt: checkedAt,
        })
        .onConflictDoUpdate({
          target: [
            crawlerDailyStats.day,
            crawlerDailyStats.crawlerName,
            crawlerDailyStats.route,
            crawlerDailyStats.statusCode,
          ],
          set: {
            hits: sql`${crawlerDailyStats.hits} + 1`,
            lastCheckedAt: checkedAt,
          },
        });
    }
  } catch {
    // Do not fail probe if D1 write hits a transient lock.
  }

  return { checkedAt, baseUrl, results };
}

export async function getCrawlerHealthSummary(days = 14) {
  const db = await getDb();
  const cutoffDay = new Date(Date.now() - Math.max(1, days) * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const rows = await db
    .select()
    .from(crawlerDailyStats)
    .where(gte(crawlerDailyStats.day, cutoffDay))
    .orderBy(desc(crawlerDailyStats.lastCheckedAt))
    .limit(40);

  return rows;
}
