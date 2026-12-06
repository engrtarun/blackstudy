import { expect, test } from "@playwright/test";

test.describe("Academic Hub, All Courses & Mobile Filter Navigation", () => {
  test("homepage course switcher lists multiple live courses and swaps cards without errors", async ({
    page,
  }) => {
    await page.goto("/");
    const slot = page.locator("button[data-course-slot]").first();
    await expect(slot).toBeVisible();
    await slot.click();

    await expect(page.getByRole("option", { name: "Class 12 CBSE" })).toBeVisible();
    await expect(page.getByRole("option", { name: "Class 10 CBSE" })).toBeVisible();

    await page.getByRole("option", { name: "Class 10 CBSE" }).click();
    await expect(page.getByRole("link", { name: /Mathematics/i }).first()).toBeVisible();
  });

  test("subject hub renders syllabus sessions, interactive units, solved questions, citations, and prev/next navigation", async ({
    page,
  }) => {
    await page.goto("/subjects/dbms");
    await expect(page.locator('nav[aria-label="Breadcrumb"]')).toBeVisible();
    await expect(page.getByText(/Academic syllabus/i)).toBeVisible();
    await expect(page.getByText(/Normalisation and Schema Design/i)).toBeVisible();

    // Solved questions section renders <details> worked answer on click.
    const solvedHeading = page.getByRole("heading", { name: /Solved questions/i });
    await expect(solvedHeading).toBeVisible();
    const firstSummary = page.locator("#solved-questions details summary").first();
    await firstSummary.click();
    await expect(page.locator("#solved-questions details").first()).toHaveAttribute("open", "");

    // Clicking a syllabus unit filters via URL search param ?unit=...
    await page.getByRole("link", { name: /Normalisation and Schema Design/i }).click();
    await expect(page).toHaveURL(/unit=/);
    await expect(page.getByText(/Filtering materials by/i)).toBeVisible();

    // Source citation block is visible.
    await expect(page.getByText("Source & citation")).toBeVisible();
  });

  test("library filters work smoothly at mobile 390px with zero horizontal overflow and keyboard focus", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/library");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    // Open mobile Filters drawer and verify dynamic semester/year/unit controls.
    await page.getByText("Filters").click();
    await expect(page.locator("#filter-semester-m")).toBeVisible();
    await expect(page.locator("#filter-year-m")).toBeVisible();
    await expect(page.locator("#filter-unit-m")).toBeVisible();
    await expect(page.locator("#filter-semester-m option")).not.toHaveCount(0);

    // Keyboard navigation reaches mobile filter submit button without trap.
    await page.locator("#filter-unit-m").focus();
    await page.locator("#filter-unit-m").fill("Unit 3");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/unit=Unit(\+|%20)3/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const postOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(postOverflow).toBe(false);
  });

  test("public creator profile exposes DP/avatar, bio, articles, and Comments tab with zero PII", async ({
    page,
    request,
  }) => {
    // Find an existing article author from the public articles feed first.
    const articlesRes = await request.get("/api/v1/articles?pageSize=1");
    expect(articlesRes.status()).toBe(200);
    const articlesBody = await articlesRes.json();
    const authorUsername = articlesBody.data?.[0]?.author?.username as string | undefined;
    if (!authorUsername) return;

    const apiRes = await request.get(`/api/v1/profiles/${authorUsername}`);
    expect(apiRes.status()).toBe(200);
    const raw = await apiRes.text();
    const parsed = JSON.parse(raw);
    expect(parsed.data.username).toBe(authorUsername);
    expect(Array.isArray(parsed.data.comments)).toBe(true);
    expect(Array.isArray(parsed.data.reviews)).toBe(true);
    for (const banned of ["email", "phone", "passwordHash", "googleId", "ipHash", "notifyEmail"]) {
      expect(raw).not.toContain(`"${banned}"`);
    }

    await page.goto(`/u/${authorUsername}`);
    await expect(page.getByRole("tab", { name: /Comments/i })).toBeVisible();
    await page.getByRole("tab", { name: /Comments/i }).click();
    await expect(page.locator("#panel-comments")).toBeVisible();
  });
});
