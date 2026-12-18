import { expect, test } from "@playwright/test";

test("home renders the catalog entry points", async ({ page }) => {
  // Pin the browser clock inside the seeded BCA December 2026 exam window.
  // ExamBanner hides once every paper is over (15 Dec 2026), so the real
  // clock would make this smoke test fail after the exam season ends.
  await page.clock.setFixedTime(new Date("2026-12-04T10:00:00+05:30"));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "All your course subjects, in one place.",
  );
  // Primary nav: bottom tabs on mobile, sidebar on desktop.
  await expect(page.getByRole("link", { name: /^Exam/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Feed", exact: true }).first()).toBeVisible();
  // Select BCA to verify the course-aware ExamBanner Schedule entry point renders.
  await page.locator("button[data-course-slot]").first().click();
  await page.getByRole("option", { name: "BCA" }).click();
  await expect(page.getByRole("link", { name: "Schedule", exact: true })).toBeVisible();
});

test("exam schedule lists every paper and links the official PDF", async ({ page, context }) => {
  await page.goto("/");
  const origin = new URL(page.url()).origin;
  await context.addCookies([
    {
      name: "blackstudy.course.v1",
      value: "bca",
      url: origin,
      sameSite: "Lax",
    },
  ]);
  await page.goto("/exams");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "BCA Semester 3, December 2026",
  );
  // The decorative subject drum is intentionally absent under reduced motion
  // or when no short subject names are seeded, so it is not a page contract.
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

test("BCA exam tab carries the DBMS question paper and answer key", async ({ page, context }) => {
  await page.goto("/");
  const origin = new URL(page.url()).origin;
  await context.addCookies([
    {
      name: "blackstudy.course.v1",
      value: "bca",
      url: origin,
      sameSite: "Lax",
    },
  ]);

  await page.goto("/exams");
  await page.getByRole("button", { name: "Question paper" }).click();
  await expect(page.getByRole("link", { name: /Download \(\d+ KB\)/ })).toHaveAttribute(
    "href",
    "/exams/bca-iii-dbms-2026.pdf",
  );

  await page.getByRole("button", { name: "Answer key" }).click();
  await expect(page.getByRole("link", { name: /Download \(\d+ KB\)/ })).toHaveAttribute(
    "href",
    "/exams/bca-iii-dbms-2026-answer-key.pdf",
  );
});

test("library search narrows the list", async ({ page }) => {
  await page.goto("/library");
  const search = page.getByRole("searchbox").first();
  await search.fill("DBMS");
  await search.press("Enter");
  await expect(page).toHaveURL(/q=DBMS/);
  await expect(page.getByText("Normalisation: 1NF to BCNF")).toBeVisible();
});

test("library search matches a subject code with no matching resource text", async ({ page }) => {
  // Open the query directly. The DBMS test above already covers the search
  // form; going through the URL here isolates the subjects.code path from
  // hydration timing, which could submit an empty q after a cold load.
  await page.goto("/library?q=BCA-302");
  await expect(page).toHaveURL(/q=BCA-302/);
  await expect(page.getByText("3 items", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "CPU scheduling notes" })).toBeVisible();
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
  await expect(page.getByText("1 items", { exact: true })).toBeVisible();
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
