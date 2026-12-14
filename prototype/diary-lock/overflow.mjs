// Find horizontal overflow at 390px.
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto("http://127.0.0.1:5180", { waitUntil: "networkidle" });
await page.waitForTimeout(400);

for (const index of [5, 6]) {
  await page.locator(".rail-item").nth(index).click();
  await page.waitForTimeout(600);
  const out = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    return [...document.querySelectorAll(".screen *")]
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          tag: el.tagName,
          cls: typeof el.className === "string" ? el.className.slice(0, 50) : "",
          left: Math.round(r.left),
          right: Math.round(r.right),
          w: Math.round(r.width),
          text: (el.textContent ?? "").trim().slice(0, 40),
        };
      })
      .filter((row) => row.right > width + 1)
      .slice(0, 14);
  });
  console.log(index, JSON.stringify(out, null, 1));
}
await browser.close();
