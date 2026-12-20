import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { runLocalD1, seedLocalVerifiedUser, sqlLiteral } from "./support/d1";

/**
 * Diary privacy contract.
 *
 * Four audiences, four gates, and every one of them is enforced server-side:
 *   1. signed out   → every /diary route bounces to /login
 *   2. another user → a page that is not yours is a 404, not a teaser
 *   3. MCP clients  → diary tools return no content while sharing is off
 *   4. shared book  → only accepted members can open a collab/partner diary;
 *      legacy per-page friends sharing is retired and never leaks
 */

const MODERN_VERSION = "2026-07-28";
const META = {
  "io.modelcontextprotocol/protocolVersion": MODERN_VERSION,
  "io.modelcontextprotocol/clientCapabilities": {},
};

/** Short, per-run unique handle that stays inside the 24-char username cap. */
function uniqueHandle() {
  return randomUUID().replace(/-/g, "").slice(0, 16);
}

function modernHeaders(method: string, name?: string) {
  return {
    "MCP-Protocol-Version": MODERN_VERSION,
    "Mcp-Method": method,
    ...(name ? { "Mcp-Name": name } : {}),
  };
}

const PRIVATE_SECRET = `private-page-marker-${randomUUID()}`;
const FRIENDS_SECRET = `friends-page-marker-${randomUUID()}`;
const SHARED_SECRET = `shared-page-marker-${randomUUID()}`;

async function loginAs(page: Page, identity: string, password: string, next: string) {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  const pane = page.locator(".auth-pane--in");
  await pane.getByLabel("Gmail, phone or username").fill(identity);
  await pane.getByLabel("Password", { exact: true }).fill(password);
  await pane.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(new RegExp(`${next.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), {
    timeout: 30_000,
  });
}

async function callCreatorTool(
  request: APIRequestContext,
  token: string,
  name: string,
  args: Record<string, unknown> = {},
) {
  const response = await request.post("/mcp/creator", {
    headers: {
      Authorization: `Bearer ${token}`,
      ...modernHeaders("tools/call", name),
    },
    data: {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { _meta: META, name, arguments: args },
    },
  });
  expect(response.status()).toBe(200);
  const body = (await response.json()) as {
    result?: { structuredContent?: Record<string, unknown>; isError?: boolean };
    error?: unknown;
  };
  expect(body.error).toBeUndefined();
  return body.result!;
}

test("every diary route requires an account first", async ({ page }) => {
  // loading.tsx streams a 200 shell first, so the redirect to /login lands on
  // the client a moment later — wait for the URL instead of reading it once.
  for (const path of ["/diary", "/diary/calendar", "/diary/new"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/, { timeout: 25_000 });
    const landed = new URL(page.url());
    expect(landed.pathname).toBe("/login");
    expect(landed.searchParams.get("next")).toBe(path);
  }
});

test("a diary page 404s for every account except its owner", async ({ page, context }) => {
  test.setTimeout(180_000);
  const unique = uniqueHandle();
  const password = "StudyPassword123!";
  const owner = seedLocalVerifiedUser({
    name: "Diary Owner",
    username: `downer_${unique}`.slice(0, 24),
    email: `donor_${unique}@gmail.com`,
    phone: null,
    password,
  });
  seedLocalVerifiedUser({
    name: "Diary Stranger",
    username: `dstr_${unique}`,
    email: `dstr_${unique}@gmail.com`,
    phone: null,
    password,
  });
  const entryId = randomUUID();
  const now = new Date().toISOString();
  runLocalD1(
    `INSERT INTO diary_entries (id, user_id, title, body, mood, tags, media_links, entry_date, created_at, updated_at, visibility) VALUES (${sqlLiteral(entryId)}, ${sqlLiteral(owner)}, 'Only mine', ${sqlLiteral(PRIVATE_SECRET)}, 'good', '[]', '[]', ${sqlLiteral(now)}, ${sqlLiteral(now)}, ${sqlLiteral(now)}, 'private');`,
  );

  // The owner reads it — the body lives in the editor textarea, not as text.
  await loginAs(page, `donor_${unique}@gmail.com`, password, "/diary");
  const own = await page.goto(`/diary/${entryId}`);
  expect(own?.status()).toBe(200);
  await expect(page.locator('textarea[name="body"]')).toHaveValue(PRIVATE_SECRET);
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);

  // Someone else gets the same not-found as an unknown id. The first response
  // is the streamed 200 shell (loading.tsx); notFound() renders on the client,
  // so assert the not-found screen itself plus zero content leakage.
  await context.clearCookies();
  await loginAs(page, `dstr_${unique}@gmail.com`, password, "/diary");
  const denied = await page.goto(`/diary/${entryId}`);
  expect([200, 404]).toContain(denied?.status());
  await expect(page.getByText("This page is missing.")).toBeVisible({ timeout: 25_000 });
  await expect(page.locator('textarea[name="body"]')).toHaveCount(0);
  await expect(page.getByText(PRIVATE_SECRET)).toHaveCount(0);

  // The stranger's own diary is empty, so nothing leaked into it either.
  const strangerDiary = await page.goto("/diary");
  expect(strangerDiary?.status()).toBe(200);
  await expect(page.getByText("No pages yet")).toBeVisible();
  await expect(page.getByText(PRIVATE_SECRET)).toHaveCount(0);
});

test("Creator MCP diary tools stay silent until sharing is switched on", async ({ page }) => {
  test.setTimeout(240_000);
  const unique = uniqueHandle();
  const password = "StudyPassword123!";
  const owner = seedLocalVerifiedUser({
    name: "Diary Sharer",
    username: `dsharer_${unique}`.slice(0, 24),
    email: `dshare_${unique}@gmail.com`,
    phone: null,
    password,
  });
  const now = new Date().toISOString();
  runLocalD1(
    `INSERT INTO diary_entries (id, user_id, title, body, mood, tags, media_links, entry_date, created_at, updated_at, visibility) VALUES (${sqlLiteral(randomUUID())}, ${sqlLiteral(owner)}, 'MCP marker', ${sqlLiteral(PRIVATE_SECRET)}, 'great', '[]', '[]', ${sqlLiteral(now)}, ${sqlLiteral(now)}, ${sqlLiteral(now)}, 'private');` +
      ` INSERT INTO diary_ai_sharing (user_id, enabled, updated_at) VALUES (${sqlLiteral(owner)}, 0, ${sqlLiteral(now)});`,
  );

  await loginAs(page, `dshare_${unique}@gmail.com`, password, "/creator-mcp");
  // Mint the PAT from inside the page so the browser attaches the session
  // cookie and the Origin header the route requires.
  const minted = (await page.evaluate(async () => {
    const response = await fetch("/api/creator/tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    return { status: response.status, body: await response.json() };
  })) as { status: number; body: { data?: { token?: string } } };
  expect(minted.status).toBe(201);
  const token = minted.body.data?.token ?? "";
  expect(token).toBeTruthy();

  // Sharing off: the status tool explains itself and the search tool reads nothing.
  const statusOff = await callCreatorTool(page.request, token, "diary_sharing_status");
  expect(statusOff.structuredContent?.enabled).toBe(false);
  expect(JSON.stringify(statusOff)).not.toContain(PRIVATE_SECRET);

  const searchOff = await callCreatorTool(page.request, token, "search_my_diary", { query: "marker" });
  expect(searchOff.structuredContent?.enabled).toBe(false);
  expect(searchOff.structuredContent?.entries).toBeUndefined();
  expect(JSON.stringify(searchOff)).not.toContain(PRIVATE_SECRET);

  // The owner flips the switch the same way /settings/ai-access does.
  const enabledAt = new Date().toISOString();
  runLocalD1(
    `UPDATE diary_ai_sharing SET enabled = 1, updated_at = ${sqlLiteral(enabledAt)} WHERE user_id = ${sqlLiteral(owner)};`,
  );
  const searchOn = await callCreatorTool(page.request, token, "search_my_diary", { query: "marker" });
  expect(searchOn.structuredContent?.enabled).toBe(true);
  const entries = searchOn.structuredContent?.entries as { body: string }[] | undefined;
  expect(Array.isArray(entries)).toBe(true);
  expect(entries!.some((entry) => entry.body.includes(PRIVATE_SECRET))).toBe(true);

  // Leave the row off so no later run inherits an opted-in account.
  runLocalD1(`UPDATE diary_ai_sharing SET enabled = 0 WHERE user_id = ${sqlLiteral(owner)};`);
});

test("legacy friends pages stay private and shared diaries need accepted membership", async ({
  page,
  context,
}) => {
  test.setTimeout(240_000);
  const unique = uniqueHandle();
  const password = "StudyPassword123!";
  const owner = seedLocalVerifiedUser({
    name: "Diary Host",
    username: `dhost_${unique}`.slice(0, 24),
    email: `dhost_${unique}@gmail.com`,
    phone: null,
    password,
  });
  const accepted = seedLocalVerifiedUser({
    name: "Accepted Friend",
    username: `dfriend_${unique}`.slice(0, 24),
    email: `dfriend_${unique}@gmail.com`,
    phone: null,
    password,
  });
  const pending = seedLocalVerifiedUser({
    name: "Pending Friend",
    username: `dpend_${unique}`.slice(0, 24),
    email: `dpend_${unique}@gmail.com`,
    phone: null,
    password,
  });

  const privateId = randomUUID();
  const friendsId = randomUUID();
  const bookId = randomUUID();
  const sharedEntryId = randomUUID();
  const now = new Date().toISOString();
  runLocalD1(
    [
      // Per-page friends sharing is retired: these legacy rows must stay private.
      `INSERT INTO diary_entries (id, user_id, title, body, mood, tags, media_links, entry_date, created_at, updated_at, visibility) VALUES (${sqlLiteral(privateId)}, ${sqlLiteral(owner)}, 'Hidden page', ${sqlLiteral(PRIVATE_SECRET)}, null, '[]', '[]', ${sqlLiteral(now)}, ${sqlLiteral(now)}, ${sqlLiteral(now)}, 'private');`,
      `INSERT INTO diary_entries (id, user_id, title, body, mood, tags, media_links, entry_date, created_at, updated_at, visibility) VALUES (${sqlLiteral(friendsId)}, ${sqlLiteral(owner)}, 'Legacy friends page', ${sqlLiteral(FRIENDS_SECRET)}, 'great', '["study"]', '[]', ${sqlLiteral(now)}, ${sqlLiteral(now)}, ${sqlLiteral(now)}, 'friends');`,
      `INSERT INTO user_follows (id, follower_id, following_id, notify_email, created_at) VALUES (${sqlLiteral(randomUUID())}, ${sqlLiteral(accepted)}, ${sqlLiteral(owner)}, 0, ${sqlLiteral(now)}), (${sqlLiteral(randomUUID())}, ${sqlLiteral(owner)}, ${sqlLiteral(accepted)}, 0, ${sqlLiteral(now)});`,
      // A collab book with one accepted member and one pending invite.
      `INSERT INTO shared_diary_books (id, owner_user_id, invited_user_id, title, book_type, status, created_at, accepted_at, updated_at) VALUES (${sqlLiteral(bookId)}, ${sqlLiteral(owner)}, ${sqlLiteral(accepted)}, 'Shared study log', 'collab', 'accepted', ${sqlLiteral(now)}, ${sqlLiteral(now)}, ${sqlLiteral(now)});`,
      `INSERT INTO shared_diary_members (id, book_id, user_id, status, created_at, accepted_at, updated_at) VALUES (${sqlLiteral(randomUUID())}, ${sqlLiteral(bookId)}, ${sqlLiteral(accepted)}, 'accepted', ${sqlLiteral(now)}, ${sqlLiteral(now)}, ${sqlLiteral(now)}), (${sqlLiteral(randomUUID())}, ${sqlLiteral(bookId)}, ${sqlLiteral(pending)}, 'pending', ${sqlLiteral(now)}, NULL, ${sqlLiteral(now)});`,
      `INSERT INTO shared_diary_entries (id, book_id, author_user_id, title, body, mood, tags, media_links, entry_date, created_at, updated_at) VALUES (${sqlLiteral(sharedEntryId)}, ${sqlLiteral(bookId)}, ${sqlLiteral(owner)}, 'Our first page', ${sqlLiteral(SHARED_SECRET)}, 'great', '["study"]', '[]', ${sqlLiteral(now)}, ${sqlLiteral(now)}, ${sqlLiteral(now)});`,
    ].join(" "),
  );

  const profilePath = `/u/dhost_${unique}`;
  const sharedPath = `/diary/shared/${bookId}`;

  // A mutual follower sees no Friends diary tab and none of the old page bodies.
  await loginAs(page, `dfriend_${unique}@gmail.com`, password, "/diary");
  await page.goto(profilePath);
  await expect(page.getByRole("tab", { name: /Friends diary/ })).toHaveCount(0);
  await expect(page.getByText(FRIENDS_SECRET)).toHaveCount(0);
  await expect(page.getByText(PRIVATE_SECRET)).toHaveCount(0);

  // Accepted members can open the shared book and read its pages only.
  await page.goto(sharedPath);
  await expect(page.getByRole("heading", { level: 1, name: "Shared study log" })).toBeVisible();
  await expect(page.getByText(SHARED_SECRET)).toBeVisible();
  await expect(page.getByText(PRIVATE_SECRET)).toHaveCount(0);
  await expect(page.getByText(FRIENDS_SECRET)).toHaveCount(0);

  // Pending members are bounced before any shared page is rendered.
  await context.clearCookies();
  await loginAs(page, `dpend_${unique}@gmail.com`, password, "/diary");
  await page.goto(sharedPath);
  await expect(page).toHaveURL(/\/diary\?share=unavailable/);
  await expect(page.getByText("That shared diary is unavailable.")).toBeVisible();
  await expect(page.getByText(SHARED_SECRET)).toHaveCount(0);

  // Signed out: the shared book sits behind the login wall, not in public.
  await context.clearCookies();
  await page.goto(sharedPath);
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText(SHARED_SECRET)).toHaveCount(0);
});

test("the calendar counts this month's pages in IST", async ({ page }) => {
  test.setTimeout(180_000);
  const unique = uniqueHandle();
  const password = "StudyPassword123!";
  const owner = seedLocalVerifiedUser({
    name: "Diary Calendar",
    username: `dcal_${unique}`.slice(0, 24),
    email: `dcal_${unique}@gmail.com`,
    phone: null,
    password,
  });
  const now = new Date();
  const earlier = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
  runLocalD1(
    [
      `INSERT INTO diary_entries (id, user_id, title, body, mood, tags, media_links, entry_date, created_at, updated_at, visibility) VALUES (${sqlLiteral(randomUUID())}, ${sqlLiteral(owner)}, 'Today', 'today page', 'great', '[]', '[]', ${sqlLiteral(now.toISOString())}, ${sqlLiteral(now.toISOString())}, ${sqlLiteral(now.toISOString())}, 'private');`,
      `INSERT INTO diary_entries (id, user_id, title, body, mood, tags, media_links, entry_date, created_at, updated_at, visibility) VALUES (${sqlLiteral(randomUUID())}, ${sqlLiteral(owner)}, 'Earlier', 'earlier page', 'okay', '[]', '[]', ${sqlLiteral(earlier.toISOString())}, ${sqlLiteral(earlier.toISOString())}, ${sqlLiteral(earlier.toISOString())}, 'private');`,
    ].join(" "),
  );

  await loginAs(page, `dcal_${unique}@gmail.com`, password, "/diary");
  // Calendar lives under the diary settings drawer's Tools section.
  await page.getByRole("button", { name: /Diary settings for/ }).click();
  const calendarLink = page
    .getByRole("dialog", { name: "Diary settings" })
    .getByRole("link", { name: "Calendar", exact: true });
  await expect(calendarLink).toBeVisible();
  await calendarLink.click();
  await expect(page).toHaveURL(/\/diary\/calendar$/);

  const expectedMonth = new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(now);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(expectedMonth);
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);

  // Seven weekday columns and at least the two pages seeded above.
  await expect(page.locator("table thead th")).toHaveCount(7);
  const stats = await page.getByText(/across \d+ days?/).textContent();
  const counted = Number(/(\d+) pages?/.exec(stats ?? "")?.[1] ?? "0");
  expect(counted).toBeGreaterThanOrEqual(1);
  // Mood markers are rendered as letters with the full word in the title.
  await expect(page.locator('table span[title="great"]')).toHaveCount(1);
});
