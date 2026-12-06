import { expect, test } from "@playwright/test";

test("course cookie controls server-rendered course content", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("blackstudy.course.v1", "bca"));

  const neutralResponse = await page.goto("/exams");
  const neutralHtml = await neutralResponse?.text();
  expect(neutralHtml).toMatch(/<h1[^>]*>Choose a course<\/h1>/);
  await expect(page.getByRole("heading", { name: "Choose a course" })).toBeVisible();

  const origin = new URL(page.url()).origin;
  await context.addCookies([
    {
      name: "blackstudy.course.v1",
      value: "cbse-12",
      url: origin,
      sameSite: "Lax",
    },
  ]);

  const selectedResponse = await page.goto("/exams");
  const selectedHtml = await selectedResponse?.text();
  expect(selectedHtml).toMatch(/<h1[^>]*>Class 12 CBSE, 2027<\/h1>/);
  await expect(page.getByRole("heading", { name: "Class 12 CBSE, 2027" })).toBeVisible();

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Class 12 CBSE");
  await expect(page.locator(".course-list a[href='/cbse/class-12/maths']")).toBeVisible();
});
