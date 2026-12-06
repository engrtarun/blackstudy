import { expect, test, type Page } from "@playwright/test";

/**
 * Discovery contract. These tests read the generated HTML/XML, not the source,
 * so they fail when a route stops emitting the canonical rules or structured
 * data the plan promises.
 */

async function jsonLdNodes(page: Page): Promise<Record<string, unknown>[]> {
  const contents = await page
    .locator('script[type="application/ld+json"]')
    .allTextContents();
  const nodes: Record<string, unknown>[] = [];
  for (const text of contents) {
    const parsed = JSON.parse(text) as unknown;
    if (Array.isArray(parsed)) {
      nodes.push(...(parsed as Record<string, unknown>[]));
    } else if (
      parsed &&
      typeof parsed === "object" &&
      Array.isArray((parsed as { "@graph"?: unknown })["@graph"])
    ) {
      nodes.push(
        ...((parsed as { "@graph": Record<string, unknown>[] })["@graph"]),
      );
    } else if (parsed && typeof parsed === "object") {
      nodes.push(parsed as Record<string, unknown>);
    }
  }
  return nodes;
}

function types(nodes: Record<string, unknown>[]) {
  return nodes.map((node) => node["@type"]).filter(Boolean) as string[];
}

test("robots.txt keeps search and training crawlers in separate groups", async ({
  request,
}) => {
  const response = await request.get("/robots.txt");
  expect(response.status()).toBe(200);
  const body = await response.text();

  const groups = body
    .split(/\r?\n\r?\n/)
    .map((group) => group.trim())
    .filter(Boolean);
  const searchGroup = groups.find((group) => /^User-Agent:\s*\*/m.test(group));
  const trainingGroup = groups.find((group) =>
    /^User-Agent:\s*GPTBot/m.test(group),
  );

  expect(searchGroup, "wildcard search group").toBeDefined();
  expect(trainingGroup, "Dedicated training-crawler group").toBeDefined();
  expect(searchGroup).toContain("Allow: /");
  // The repo default is training opt-out. If the owner deliberately enables
  // training, update this test together with docs/CONTENT-POLICY.md.
  expect(trainingGroup).toContain("Disallow: /");
  expect(searchGroup).not.toContain("GPTBot");
  expect(body).toMatch(/Sitemap:\s*https?:\/\/.+\/sitemap\.xml/i);
});

test("sitemap lists courses, CBSE pages, subjects and resources", async ({
  request,
}) => {
  const response = await request.get("/sitemap.xml");
  expect(response.status()).toBe(200);
  const body = await response.text();

  for (const path of [
    "/courses",
    "/courses/bca",
    "/courses/class-12-cbse",
    "/courses/class-10-cbse",
    "/cbse/class-12/maths",
    "/cbse/class-12/biology",
    "/cbse/class-12/chemistry",
    "/cbse/class-12/physics",
    "/cbse/class-12/english",
    "/cbse/class-12/computer-science",
    "/cbse/class-12/fine-arts",
    "/cbse/class-10/maths",
    "/cbse/class-10/hindi",
    "/cbse/class-10/english",
    "/subjects/dbms",
    "/library/dbms-normalisation-cheatsheet",
    "/api-docs",
  ]) {
    expect(body, `sitemap contains ${path}`).toContain(path);
  }
  expect(body).toMatch(/<loc>https?:\/\//);
  expect(body).not.toContain("undefined");
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  if (configuredSiteUrl && !configuredSiteUrl.includes("localhost")) {
    expect(body).not.toContain("localhost");
  }
});

test("class-10-cbse course page returns 200 with Class 10 CBSE board links", async ({ page }) => {
  const response = await page.goto("/courses/class-10-cbse");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Class 10 CBSE");
  await expect(page.getByRole("link", { name: /Mathematics/i }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Hindi/i }).first()).toBeVisible();
});

test("dynamic OG image endpoint renders PNG and pages declare og:image + twitter", async ({
  request,
  page,
}) => {
  const ogRes = await request.get("/api/og?title=DBMS%20Notes&code=BCA-301");
  expect(ogRes.status()).toBe(200);
  expect(ogRes.headers()["content-type"]).toContain("image/png");

  await page.goto("/cbse/class-12/maths");
  const ogImage = await page.locator('meta[property="og:image"]').getAttribute("content");
  const twitterCard = await page.locator('meta[name="twitter:card"]').getAttribute("content");
  expect(ogImage).toBeTruthy();
  expect(twitterCard).toBe("summary_large_image");
  const nodes = await jsonLdNodes(page);
  const kinds = types(nodes);
  expect(kinds).toContain("Course");
  expect(kinds).toContain("VideoObject");
});

test("server-rendered HTML works with JavaScript disabled", async ({ browser, request }) => {
  // Verify the raw SSR payload contains full academic content before opening a
  // JS-disabled Chromium context (which also warms dev-mode route compilation).
  const ssr = await request.get("/subjects/dbms");
  expect(ssr.status()).toBe(200);
  const ssrHtml = await ssr.text();
  expect(ssrHtml).toContain("Database Management Systems");
  expect(ssrHtml).toMatch(/Normalisation/i);
  expect(ssrHtml).toContain('aria-label="Breadcrumb"');

  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/subjects/dbms");
  // Wait for Next.js SSR chunk flush without JS; with (site)/loading.tsx in dev
  // mode, the hydrated swap script ($RC) does not execute when JS is off, so verify
  // the real heading, syllabus topic, and breadcrumbs exist in the server-rendered DOM.
  await expect(page.locator("h1").first()).toBeAttached();
  expect(await page.locator("h1").first().textContent()).toContain("Database Management Systems");
  const domText = await page.evaluate(() => document.body.textContent ?? "");
  expect(domText).toMatch(/Normalisation/i);
  await expect(page.locator('nav[aria-label="Breadcrumb"]').first()).toBeAttached();
  await context.close();
});

test("filtered articles and reviews URLs stay noindex and followable", async ({ page }) => {
  for (const path of ["/articles?q=DBMS", "/reviews?sort=oldest"]) {
    await page.goto(path);
    const robots = await page.locator('meta[name="robots"]').first().getAttribute("content");
    expect(robots, path).toContain("noindex");
    expect(robots, path).toContain("follow");
  }
});

test("home has one WebSite and one Organization graph", async ({ page }) => {
  await page.goto("/");
  const nodes = await jsonLdNodes(page);
  const kinds = types(nodes);

  expect(kinds.filter((type) => type === "WebSite")).toHaveLength(1);
  expect(kinds.filter((type) => type === "Organization")).toHaveLength(1);
  expect(kinds).toContain("CollectionPage");
});

test("course page has one site graph plus its own collection page", async ({ page }) => {
  await page.goto("/courses/bca");
  const kinds = types(await jsonLdNodes(page));

  expect(kinds.filter((type) => type === "WebSite")).toHaveLength(1);
  expect(kinds.filter((type) => type === "Organization")).toHaveLength(1);
  expect(kinds).toContain("CollectionPage");
  expect(kinds).toContain("BreadcrumbList");
});

test("CBSE page describes a learning resource about the course", async ({ page }) => {
  await page.goto("/cbse/class-12/maths");
  const nodes = await jsonLdNodes(page);
  const resource = nodes.find((node) => node["@type"] === "LearningResource");

  expect(resource).toBeDefined();
  expect(resource?.name).toBe("CBSE Class 12 Mathematics");
  expect(resource?.identifier).toBe("041");
});

test("filtered library URLs are noindex but followable", async ({ page }) => {
  await page.goto("/library?q=DBMS");

  const robots = await page
    .locator('meta[name="robots"]')
    .first()
    .getAttribute("content");
  expect(robots).toContain("noindex");
  expect(robots).toContain("follow");

  const canonical = await page
    .locator('link[rel="canonical"]')
    .getAttribute("href");
  expect(canonical).toBeTruthy();
  expect(canonical?.endsWith("/library")).toBe(true);
});

test("plain pagination stays indexable and self-canonical", async ({ page }) => {
  await page.goto("/library?page=2");

  const robots = await page
    .locator('meta[name="robots"]')
    .first()
    .getAttribute("content");
  expect(robots).not.toContain("noindex");

  const canonical = await page
    .locator('link[rel="canonical"]')
    .getAttribute("href");
  expect(canonical?.endsWith("/library?page=2")).toBe(true);
});
