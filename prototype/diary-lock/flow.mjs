// Interactive state shots at 390px for the diary-lock prototype.
import { chromium } from "@playwright/test";

const out = "C:/Users/pocot/AppData/Local/Temp/opencode/diary-lock-shots";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto("http://127.0.0.1:5180", { waitUntil: "networkidle" });
await page.waitForTimeout(500);

const chapter = async (index) => {
  await page.locator(".rail-item").nth(index).click();
  await page.waitForTimeout(700);
};

await chapter(5);
await page.getByRole("button", { name: /Approve with PIN/i }).click();
await page.waitForTimeout(400);
for (const digit of ["4", "8", "2", "6"]) {
  await page.getByRole("button", { name: digit, exact: true }).click();
  await page.waitForTimeout(120);
}
await page.waitForTimeout(1100);
await page.screenshot({ path: `${out}/flow-mcp-granted.png`, fullPage: true });

await chapter(6);
await page.getByRole("button", { name: "Reveal PIN" }).click();
await page.waitForTimeout(300);
await page.getByRole("button", { name: /Reveal the digits/i }).click();
await page.waitForTimeout(400);
await page.locator(".dialog input[type=password]").fill("adminpass123");
await page.locator(".dialog select").selectOption({ index: 1 });
await page.getByRole("button", { name: /Reveal for 60 seconds/i }).click();
await page.waitForTimeout(700);
await page.screenshot({ path: `${out}/flow-admin-reveal.png`, fullPage: false });
await page.keyboard.press("Escape").catch(() => {});
await page.mouse.click(5, 5).catch(() => {});
await page.waitForTimeout(400);

await chapter(7);
await page.getByRole("button", { name: "Arrange" }).click();
await page.waitForTimeout(500);
const boxes = page.locator(".arow .checkbox");
await boxes.nth(1).click();
await boxes.nth(3).click();
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/flow-pages-arrange.png`, fullPage: true });

await browser.close();
console.log("flows captured");
