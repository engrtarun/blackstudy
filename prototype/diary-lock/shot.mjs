// One-off visual check for the diary-lock prototype. Not part of the test suite.
// Usage: bun prototype/diary-lock/shot.mjs <outDir>
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const out = process.argv[2] ?? "C:/Users/pocot/AppData/Local/Temp/opencode/diary-lock-shots";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();

for (const [label, viewport] of [
  ["desktop", { width: 1440, height: 1000 }],
  ["mobile", { width: 390, height: 844 }],
]) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  await page.goto("http://127.0.0.1:5180", { waitUntil: "networkidle" });
  await page.waitForTimeout(900);

  const count = await page.locator(".rail-item").count();
  for (let index = 0; index < count; index++) {
    await page.locator(".rail-item").nth(index).click();
    await page.waitForTimeout(750);
    await page.screenshot({
      path: `${out}/${label}-${String(index + 1).padStart(2, "0")}.png`,
      fullPage: true,
    });
  }
  await page.close();
}

await browser.close();
console.log("shots in", out);
