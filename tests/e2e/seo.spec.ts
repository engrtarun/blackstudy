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
    "/cbse/class-12/maths",
    "/cbse/class-12/physics",
    "/cbse/class-12/computer-science",
    "/subjects/dbms",
    "/library/dbms-normalisation-cheatsheet",
    "/api-docs",
  ]) {
    expect(body, `sitemap contains ${path}`).toContain(path);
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
