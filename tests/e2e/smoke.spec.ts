import { expect, test } from "@playwright/test";

test("home renders the catalog entry points", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "The shelf your syllabus assumes you already have",
  );
  // The exam banner is visible at every width and is the fastest route in.
  await expect(page.getByRole("link", { name: "Open schedule" })).toBeVisible();
  // Full nav lives behind the menu on mobile, in the sidebar on desktop.
  const menuButton = page.getByRole("button", { name: "Open menu" });
  if (await menuButton.isVisible()) await menuButton.click();
  await expect(page.getByRole("link", { name: "Exams", exact: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "All material" }).first()).toBeVisible();
});

test("exam schedule lists every paper and links the official PDF", async ({ page }) => {
  await page.goto("/exams");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("BCA III Semester");
  // All five papers are in the document, as text — the PDF is not required
  // to know the dates.
  for (const subject of [
    "Probability & Statistics",
    "Database Management Systems",
    "Python Programming",
    "Software Engineering",
    "Basics of Data Analytics Using Spreadsheet",
  ]) {
    await expect(page.getByRole("heading", { name: subject })).toBeVisible();
  }
  await expect(page.getByRole("link", { name: /Download \(\d+ KB\)/ })).toHaveAttribute(
    "href",
    "/exams/bca-iii-dec-2026.pdf",
  );
  await expect(page.getByRole("link", { name: /Add all papers to your calendar/ })).toBeVisible();
});

test("library search narrows the list", async ({ page }) => {
  await page.goto("/library");
  const search = page.getByRole("searchbox").first();
  await search.fill("DBMS");
  await search.press("Enter");
  await expect(page).toHaveURL(/q=DBMS/);
  await expect(page.getByText("Normalisation, from 1NF to BCNF")).toBeVisible();
});

test("library search matches a subject code with no matching resource text", async ({ page }) => {
  await page.goto("/library");
  const search = page.getByRole("searchbox").first();
  // BCA-302 is the Operating Systems subject code. It appears in no seeded
  // resource title, description, chapter, topic, or tag, so this proves the
  // subjects.code path independently.
  await search.fill("BCA-302");
  await search.press("Enter");
  await expect(page).toHaveURL(/q=BCA-302/);
  await expect(page.getByText("3 entries")).toBeVisible();
  await expect(page.getByRole("heading", { name: "CPU scheduling, with the exercises" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Operating Systems: Three Easy Pieces" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Operating Systems paper archive" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Normalisation, from 1NF to BCNF" })).toHaveCount(0);
});

test("library search matches a subject name with no matching resource text", async ({ page }) => {
  await page.goto("/library");
  const search = page.getByRole("searchbox").first();
  // The full subject name appears in no seeded resource title, description,
  // chapter, topic, or tag; only subjects.name can produce this match.
  await search.fill("Design and Analysis of Algorithms");
  await search.press("Enter");
  await expect(page).toHaveURL(/q=Design/);
  await expect(page.getByText("1 entries")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Greedy versus dynamic programming" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Normalisation, from 1NF to BCNF" })).toHaveCount(0);
});

test("unknown route shows the 404 page, not a crash", async ({ page }) => {
  const response = await page.goto("/definitely-not-a-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("calendar export returns valid ICS", async ({ page }) => {
  const response = await page.request.get("/exams/calendar");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/calendar");
  const body = await response.text();
  expect(body).toContain("BEGIN:VCALENDAR");
  expect(body).toContain("SUMMARY:Probability & Statistics (0322301)");
  expect(body).toContain("END:VCALENDAR");
  // Exam wall-clock times must stay in IST in calendar clients.
  expect(body).toContain("BEGIN:VTIMEZONE");
  expect(body).toContain("TZID:Asia/Kolkata");
  expect(body).toContain("TZOFFSETFROM:+0530");
  expect(body).toContain("TZOFFSETTO:+0530");
  expect(body).toContain("DTSTART;TZID=Asia/Kolkata:20261205T093000");
  expect(body).toContain("DTEND;TZID=Asia/Kolkata:20261205T123000");
});
