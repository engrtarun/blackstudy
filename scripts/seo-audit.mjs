#!/usr/bin/env node
/**
 * Crawl /sitemap.xml and check every URL for the basics Google needs:
 * HTTP 200, an indexable robots meta, a self-canonical and exactly one H1.
 * Also reports title/description length and duplicates.
 *
 * Usage:
 *   node scripts/seo-audit.mjs
 *   node scripts/seo-audit.mjs https://blackstudy.pages.dev
 *
 * Read-only: it fetches public pages and prints a report. Exit code 1 means at
 * least one hard issue (status, robots, canonical, H1, title) was found.
 */

const base = (process.argv[2] ?? "https://blackstudy.pages.dev").replace(/\/+$/, "");
const CONCURRENCY = Math.max(1, Number(process.env.SEO_AUDIT_CONCURRENCY) || 3);
const DELAY_MS = Math.max(0, Number(process.env.SEO_AUDIT_DELAY_MS) || 0);
const ATTEMPTS = 3;
const TIMEOUT_MS = 30_000;
const RETRY_STATUS = new Set([429, 500, 502, 503, 504]);

const sitemapUrl = `${base}/sitemap.xml`;
const xml = await (await fetch(sitemapUrl, { signal: AbortSignal.timeout(TIMEOUT_MS) })).text();
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

if (urls.length === 0) {
  console.error(`No <loc> entries found in ${sitemapUrl}`);
  process.exit(1);
}

const rows = [];
const issues = [];
const queue = [...urls];

function pick(html, pattern) {
  const match = html.match(pattern);
  return match ? match[1].replace(/\s+/g, " ").trim() : null;
}

function normalize(url) {
  return url.replace(/\/+$/, "");
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let retries = 0;

/**
 * Cloudflare occasionally answers a burst of requests with a 503 (and
 * Googlebot retries those too). A single 503 is not a site defect, so retry
 * with backoff before counting it against the page.
 */
async function fetchWithRetry(url) {
  let lastError = null;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      const res = await fetch(url, {
        redirect: "follow",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!RETRY_STATUS.has(res.status) || attempt === ATTEMPTS) return res;
      lastError = new Error(`HTTP ${res.status}`);
    } catch (error) {
      lastError = error;
      if (attempt === ATTEMPTS) throw error;
    }
    retries += 1;
    console.error(`retry ${retries}: ${url} (${lastError?.message ?? "network"})`);
    await sleep(1_500 * attempt + Math.floor(Math.random() * 500));
  }
  throw lastError;
}

async function check(url) {
  try {
    const res = await fetchWithRetry(url);
    const html = await res.text();
    const robots = pick(html, /<meta[^>]+name="robots"[^>]+content="([^"]*)"/i) ?? "(none)";
    const canonical = pick(html, /<link[^>]+rel="canonical"[^>]+href="([^"]*)"/i);
    const title = pick(html, /<title[^>]*>([\s\S]*?)<\/title>/i) ?? "";
    const description =
      pick(html, /<meta[^>]+name="description"[^>]+content="([^"]*)"/i) ?? "";
    const h1 = (html.match(/<h1[^>]*>/gi) ?? []).length;

    rows.push({ url, status: res.status, robots, canonical, title, description, h1 });

    if (res.status !== 200) issues.push(`${url} -> HTTP ${res.status}`);
    if (/noindex/i.test(robots)) issues.push(`${url} -> robots: ${robots}`);
    if (!canonical) issues.push(`${url} -> missing canonical`);
    else if (normalize(canonical) !== normalize(url)) {
      issues.push(`${url} -> canonical points to ${canonical}`);
    }
    if (h1 !== 1) issues.push(`${url} -> ${h1} H1 elements`);
    if (!title) issues.push(`${url} -> missing <title>`);
  } catch (error) {
    rows.push({ url, status: 0, robots: "-", canonical: null, title: "", description: "", h1: 0 });
    issues.push(`${url} -> ${String(error).slice(0, 100)}`);
  }
}

await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length > 0) {
      const url = queue.shift();
      if (url) await check(url);
      if (DELAY_MS > 0 && queue.length > 0) await sleep(DELAY_MS);
    }
  }),
);

function countBy(values) {
  return values.reduce((map, value) => {
    map[value] = (map[value] ?? 0) + 1;
    return map;
  }, {});
}

function duplicates(values) {
  return Object.entries(countBy(values)).filter(([, count]) => count > 1);
}

const titles = rows.map((row) => row.title);
const descriptions = rows.map((row) => row.description).filter(Boolean);
const average = (values) =>
  values.length === 0 ? 0 : Math.round(values.reduce((sum, value) => sum + value.length, 0) / values.length);

console.log(`SEO audit: ${base}`);
console.log(`Sitemap: ${urls.length} URLs`);
console.log(`Retries: ${retries}`);
console.log(`Status: ${JSON.stringify(countBy(rows.map((row) => row.status)))}`);
console.log(`Robots: ${JSON.stringify(countBy(rows.map((row) => row.robots)))}`);
console.log(`H1 count: ${JSON.stringify(countBy(rows.map((row) => row.h1)))}`);
console.log(
  `Titles: avg ${average(titles)}, >60 ${titles.filter((t) => t.length > 60).length}, ` +
    `>70 ${titles.filter((t) => t.length > 70).length}, duplicates ${duplicates(titles).length}`,
);
console.log(
  `Descriptions: avg ${average(descriptions)}, >160 ${descriptions.filter((d) => d.length > 160).length}, ` +
    `missing ${rows.filter((row) => !row.description).length}, duplicates ${duplicates(descriptions).length}`,
);
for (const [value, count] of duplicates(titles).slice(0, 5)) {
  console.log(`  duplicate title x${count}: ${value.slice(0, 100)}`);
}
console.log(`Hard issues: ${issues.length}`);
for (const issue of issues.slice(0, 50)) console.log(`  - ${issue}`);

if (issues.length > 0) process.exitCode = 1;
