// One-off measurements for the diary-lock prototype.
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto("http://127.0.0.1:5180", { waitUntil: "networkidle" });
await page.waitForTimeout(500);

const count = await page.locator(".rail-item").count();
const rows = [];
for (let index = 0; index < count; index++) {
  await page.locator(".rail-item").nth(index).click();
  await page.waitForTimeout(600);
  rows.push(
    await page.evaluate(() => {
      const screen = document.querySelector(".screen");
      const device = document.querySelector(".device");
      return {
        title: document.querySelector(".notes h2")?.textContent,
        docH: document.documentElement.scrollHeight,
        screenH: Math.round(screen.getBoundingClientRect().height),
        screenScroll: screen.scrollHeight,
        deviceH: Math.round(device.getBoundingClientRect().height),
        screenW: Math.round(screen.getBoundingClientRect().width),
      };
    }),
  );
}
console.log(rows);

const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
await mobile.goto("http://127.0.0.1:5180", { waitUntil: "networkidle" });
await mobile.waitForTimeout(400);
const mcount = await mobile.locator(".rail-item").count();
const mrows = [];
for (let index = 0; index < mcount; index++) {
  await mobile.locator(".rail-item").nth(index).click();
  await mobile.waitForTimeout(500);
  mrows.push(
    await mobile.evaluate(() => ({
      title: document.querySelector(".notes h2")?.textContent,
      docW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      docH: document.documentElement.scrollHeight,
      screenH: Math.round(document.querySelector(".screen").getBoundingClientRect().height),
    })),
  );
}
console.log(mrows);
await browser.close();
