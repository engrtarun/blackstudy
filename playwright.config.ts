import { defineConfig, devices } from "@playwright/test";

/**
 * Smoke suite only: it proves the routes render and the core flows respond.
 * Deeper interaction tests belong next to the feature they cover.
 * The dev server is reused when one is already running (local loop), and
 * started fresh in CI.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  timeout: 60_000,
  reporter: process.env.CI ? "github" : "list",
  // Dev-mode route compilation can take longer than the default 5s on a cold
  // worker, especially with four parallel projects. Real assertions still fail.
  expect: { timeout: 10_000 },
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"] },
    },
    {
      name: "desktop-chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "bun run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
