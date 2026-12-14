import { chromium } from "@playwright/test";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto("http://127.0.0.1:5180", { waitUntil: "networkidle" });
await page.waitForTimeout(400);

await page.locator(".rail-item").nth(6).click();
await page.waitForTimeout(600);
await page.getByRole("button", { name: "Reveal PIN" }).click();
await page.waitForTimeout(300);
await page.getByRole("button", { name: /Reveal the digits/i }).click();
await page.waitForTimeout(400);
await page.locator(".dialog input[type=password]").fill("adminpass123");
await page.locator(".dialog select").selectOption({ index: 1 });
await page.getByRole("button", { name: /Reveal for 60 seconds/i }).click();
await page.waitForTimeout(700);

const info = await page.evaluate(() => {
  const overlay = document.querySelector(".overlay");
  const dialog = document.querySelector(".dialog");
  const chain = [];
  let el = overlay;
  while (el && el !== document.documentElement) {
    const cs = getComputedStyle(el);
    chain.push({
      tag: el.tagName,
      cls: typeof el.className === "string" ? el.className : "",
      transform: cs.transform,
      filter: cs.filter,
      willChange: cs.willChange,
      contain: cs.contain,
      position: cs.position,
      overflow: cs.overflow,
    });
    el = el.parentElement;
  }
  return {
    scrollY: window.scrollY,
    overlay: overlay?.getBoundingClientRect().toJSON(),
    dialog: dialog?.getBoundingClientRect().toJSON(),
    dialogScroll: dialog?.scrollTop,
    chain,
  };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
