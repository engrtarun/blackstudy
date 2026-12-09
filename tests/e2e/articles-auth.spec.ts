import { execFileSync } from "node:child_process";
import { pbkdf2Sync, randomBytes, randomUUID } from "node:crypto";
import { unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { expect, test } from "@playwright/test";

function crc32(buf: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i]!;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const payload = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(payload), 0);
  return Buffer.concat([len, payload, crc]);
}

function solidPngBase64(width: number, height: number) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 0;
  const row = Buffer.alloc(1 + width, 16);
  row[0] = 0;
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]).toString("base64");
}

function sleepSync(ms: number) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function runLocalD1(sql: string) {
  // Passing SQL through `--command` breaks on Windows: `shell: true` lets cmd
  // parse names like "Tarun Dilwal | AgenticEngr" and the base64 image as
  // commands. Keep the SQL in a file so the shell only sees a plain path.
  const file = join(tmpdir(), `blackstudy-e2e-${randomUUID()}.sql`);
  writeFileSync(file, sql, "utf8");
  try {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        execFileSync(
          "bunx",
          ["wrangler", "d1", "execute", "blackstudy", "--local", "--file", file],
          {
            shell: process.platform === "win32",
            stdio: "pipe",
            // Two Playwright workers seed the same local D1 file. Without a
            // timeout a SQLite busy wait can block the event loop forever and
            // the test timeout never fires; bound each attempt and back off.
            timeout: 120_000,
            killSignal: "SIGKILL",
          },
        );
        return;
      } catch (err) {
        if (attempt === 2) throw err;
        sleepSync(1_000 * (attempt + 1));
      }
    }
  } finally {
    try {
      unlinkSync(file);
    } catch {
      // Temp cleanup is best-effort.
    }
  }
}

function ensureE2EFixtures() {
  const pngBytes = Buffer.from(solidPngBase64(1080, 1080), "base64");
  const pngB64 = pngBytes.toString("base64");
  // Insert parent users before child media_uploads and articles to satisfy foreign keys.
  const sql = [
    `INSERT OR IGNORE INTO users (id, name, username, email, phone, password_hash, google_id, avatar_url, bio, social_links, verified_badge, follower_offset, role, created_at, updated_at) VALUES ('f0000000-0000-4000-8000-000000000001', 'Tarun Dilwal | AgenticEngr', 'engrtarundilwal', NULL, NULL, NULL, NULL, '/api/media/f2222222-0000-4000-8000-000000000002', 'Web Designer & Full Stack AI Developer', '{}', 1, 12200, 'trusted', '2026-12-05T00:00:00.000Z', '2026-12-05T00:00:00.000Z');`,
    `INSERT OR IGNORE INTO users (id, name, username, email, phone, password_hash, google_id, avatar_url, bio, social_links, verified_badge, follower_offset, role, created_at, updated_at) VALUES ('d0000000-0000-4000-8000-000000000001', 'Tarun Demo', 'testdemo', NULL, NULL, NULL, NULL, NULL, 'BCA student testing BlackStudy profiles and community articles.', '{}', 0, 0, 'member', '2026-12-05T00:00:00.000Z', '2026-12-05T00:00:00.000Z');`,
    `INSERT OR IGNORE INTO media_uploads (id, uploader_id, mime_type, filename, size_bytes, data_base64, created_at, purpose, provider, url) VALUES ('f2222222-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000001', 'image/png', 'founder-dp.png', ${pngBytes.byteLength}, ${sqlLiteral(pngB64)}, '2026-12-05T00:00:00.000Z', 'avatar', 'd1', NULL);`,
    `INSERT OR IGNORE INTO articles (id, slug, author_id, subject_id, title, summary, content, tags, view_count, status, published_at, created_at, updated_at) VALUES ('d0000000-0000-4000-8000-000000000201', 'c-pointers-and-memory-layout-guide', 'd0000000-0000-4000-8000-000000000001', NULL, 'Pointers & Memory Layout in C: Visual Cheat Sheet', 'Visual guide to stack frames, heap allocation, and pointer arithmetic.', '## Memory Segments\nStack, heap, data, and text segments.\n\n## Pointer Arithmetic\nDereferencing addresses cleanly.', '["c","pointers","memory"]', 0, 'published', '2026-12-05T10:00:00.000Z', '2026-12-05T10:00:00.000Z', '2026-12-05T10:00:00.000Z');`,
  ].join(" ");
  runLocalD1(sql);
}

test.beforeAll(() => {
  ensureE2EFixtures();
});

function hashLocalPassword(password: string) {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(password, salt, 100_000, 32, "sha256");
  return `pbkdf2_sha256$100000$${salt.toString("hex")}$${hash.toString("hex")}`;
}

function sqlLiteral(value: string | null) {
  if (value === null) return "NULL";
  return `'${value.replaceAll("'", "''")}'`;
}

function seedLocalVerifiedUser({
  name,
  username,
  email,
  phone,
  password,
}: {
  name: string;
  username: string;
  email: string;
  phone: string | null;
  password: string;
}) {
  const now = new Date().toISOString();
  const id = randomUUID();
  const passwordHash = hashLocalPassword(password);
  const sql = `INSERT INTO users (id, name, username, email, phone, password_hash, role, created_at, updated_at) VALUES (${sqlLiteral(id)}, ${sqlLiteral(name)}, ${sqlLiteral(username)}, ${sqlLiteral(email)}, ${sqlLiteral(phone)}, ${sqlLiteral(passwordHash)}, 'member', ${sqlLiteral(now)}, ${sqlLiteral(now)});`;
  runLocalD1(sql);
}

// Minimal valid 1x1 GIF89a bytes so upload verification exercises real magic-byte checks.
const TINY_GIF = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64",
);

// Minimal valid 1x1 PNG bytes for DP upload checks.
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test("complete creator journey: editorial /articles, reading UX, creator profile, username & custom links, DP upload, and moderation", async ({
  page,
}, testInfo) => {
  // Six minutes: this is a full signup → write → cover/body upload → profile →
  // moderation → archive journey with screenshots, and every navigation
  // compiles a route in dev mode. Real assertion failures still fail.
  test.setTimeout(360_000);
  const isDesktop = testInfo.project.name === "desktop-chromium";
  const stamp = Date.now();
  const suffix = testInfo.project.name.replace(/[^a-z0-9]/gi, "").toLowerCase();
  const unique = `${stamp}_${suffix}`;
  const username = `stu_${unique}`.slice(0, 24);
  const nextUsername = `pub_${unique}`.slice(0, 24);
  const gmail = `${username}@gmail.com`;
  const password = "StudyPassword123!";
  const title = `DBMS Guide ${unique}`;
  const phoneDigits = `9${String(stamp).slice(-8)}${suffix.startsWith("mobile") ? "1" : "2"}`;

  // 1. Editorial /articles discovery renders with slim 72px hover-expanding desktop rail, Latest/Oldest links, zero views counters, and zero overflow.
  await page.goto("/articles");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Articles");
  await expect(page.getByRole("link", { name: "Latest", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Oldest", exact: true })).toBeVisible();
  await expect(page.getByText(/\b\d+\s+views\b/i)).toHaveCount(0);
  if (isDesktop) {
    const rail = page.getByLabel("Desktop navigation");
    await expect(rail).toBeVisible();
    const collapsedBox = await rail.boundingBox();
    expect(collapsedBox?.width).toBeLessThanOrEqual(80);
    await expect
      .poll(
        async () => {
          const width = (await rail.boundingBox())?.width ?? 0;
          if (width <= 80) {
            await page.mouse.move(720, 120);
            await rail.getByRole("link", { name: "Home", exact: true }).hover();
          }
          return (await rail.boundingBox())?.width ?? 0;
        },
        { timeout: 10_000 },
      )
      .toBeGreaterThanOrEqual(220);
    await expect(rail.getByRole("button", { name: "Course" })).toBeVisible();
    await expect(rail.getByRole("link", { name: "Saved" })).toBeVisible();
    await rail.getByRole("button", { name: "More" }).click();
    await expect(page.getByRole("menu", { name: "More options" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.mouse.move(720, 120);
    await expect
      .poll(async () => (await rail.boundingBox())?.width ?? 999, { timeout: 5_000 })
      .toBeLessThanOrEqual(80);
  }
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
  await page.screenshot({ path: testInfo.outputPath("articles-discovery.png"), fullPage: true });

  // 2. Unauthenticated /dashboard and /write redirect to /login; capture Three.js /login stage.
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/, { timeout: 25_000 });
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Sign in/i, {
    timeout: 25_000,
  });
  // The stage renders a Three.js canvas when WebGL is available and a dot-grid
  // fallback under reduced motion / software rendering, so accept either.
  await expect(page.locator(".auth-stage-wrap")).toBeVisible();
  await expect(page.locator("section canvas, section .dot-grid").first()).toBeVisible({
    timeout: 15_000,
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: testInfo.outputPath("login-threejs.png") });
  await page.goto("/write");
  await expect(page).toHaveURL(/\/login/, { timeout: 25_000 });
  // Google OAuth is optional in local/CI runs (no client id/secret), so the
  // button may not render. When it does, it must carry the sanitized next path.
  const googleLink = page.getByRole("link", { name: "Continue with Google" });
  if (await googleLink.count()) {
    await expect(googleLink).toHaveAttribute("href", "/api/auth/google?next=%2Fwrite");
  }

  // 3. Reject non-Gmail emails on /signup, then register with @gmail.com; capture animated /signup deck/curtain.
  await page.goto("/signup");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Create account/i, {
    timeout: 25_000,
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: testInfo.outputPath("signup-animated.png") });
  await page.waitForTimeout(900);
  const signupPane = page.locator(".auth-pane--up");
  await signupPane.getByLabel("Full name").fill("Aarav Tester");
  await signupPane.getByLabel("Username", { exact: true }).fill(username);
  await signupPane.getByLabel("Gmail or phone").fill("aarav@yahoo.com");
  await signupPane.getByLabel("Password", { exact: true }).fill(password);
  await signupPane.getByLabel("Confirm password").fill(password);
  await signupPane.getByRole("button", { name: "Send verification code" }).click();
  await expect(page.locator("#signup-contact-error")).toContainText(
    "Only @gmail.com addresses or valid phone numbers are allowed.",
    { timeout: 20_000 },
  );

  await signupPane.getByLabel("Gmail or phone").fill(gmail);
  await signupPane.getByLabel("Password", { exact: true }).fill(password);
  await signupPane.getByLabel("Confirm password").fill(password);
  await signupPane.getByRole("button", { name: "Send verification code" }).click();
  // Gmail OTP challenge step activates instead of instant account creation.
  await expect(signupPane.getByText("Verify your Gmail")).toBeVisible({ timeout: 20_000 });
  await expect(signupPane.getByText("Check your inbox")).toBeVisible();
  await signupPane.getByLabel("6-digit code").fill("000000");
  await signupPane.getByRole("button", { name: /Verify & create account/i }).click();
  await expect(signupPane.getByText(/That code is not correct/i)).toBeVisible({ timeout: 20_000 });

  // Provision verified test member in local D1 and authenticate through /login UI.
  seedLocalVerifiedUser({
    name: "Aarav Tester",
    username,
    email: gmail,
    phone: null,
    password,
  });
  await page.goto("/login?next=/write");
  const loginPane = page.locator(".auth-pane--in");
  await loginPane.getByLabel("Gmail, phone or username").fill(gmail);
  await loginPane.getByLabel("Password", { exact: true }).fill(password);
  await loginPane.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/^https?:\/\/[^/]+\/write$/, { timeout: 25_000 });
  await expect(page.getByLabel("Article title")).toBeVisible({ timeout: 20_000 });

  // Capture clean home (including live Creators + Articles global search), galaxy animation stages & footer screenshots.
  await page.goto("/");
  if (isDesktop) {
    await expect(page.getByLabel("Desktop navigation")).toBeVisible();
  }
  const heroInput = page.locator("#hero-search input[type='search']");
  await heroInput.click();
  await heroInput.fill("engrtarun");
  await expect(page.locator("#hero-search").getByText("@engrtarundilwal")).toBeVisible({
    timeout: 15_000,
  });
  await heroInput.press("Escape");

  const librarySearchCheck = await page.goto("/library?q=Pointers");
  expect(librarySearchCheck?.status()).toBe(200);
  await expect(page.locator("#articles-matches")).toContainText(/Pointers & Memory Layout/i);

  await page.goto("/");
  if (!isDesktop) {
    await expect(
      page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Articles" }),
    ).toBeVisible();
  }
  const galaxy = page.locator(".galaxy-story");
  await expect(galaxy).toBeVisible();
  await expect(galaxy.locator(".galaxy-cta-main")).toContainText("See other projects");
  await expect(galaxy.getByRole("link", { name: /Open Tarun's GitHub profile/i })).toHaveCount(1);
  await page.evaluate(() => {
    const el = document.querySelector(".galaxy-story") as HTMLElement | null;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top, behavior: "instant" as ScrollBehavior });
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: testInfo.outputPath("galaxy-start.png") });
  await page.evaluate(() => {
    const el = document.querySelector(".galaxy-story") as HTMLElement | null;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + el.offsetHeight * 0.45, behavior: "instant" as ScrollBehavior });
  });
  await page.waitForTimeout(850);
  await page.screenshot({ path: testInfo.outputPath("galaxy-mid.png") });

  await expect(page.locator("footer").getByRole("link", { name: "About", exact: true })).toBeVisible();
  await expect(page.locator("footer").getByRole("link", { name: "Vedixa AI" })).toBeVisible();
  await page.locator("footer").scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("footer.png") });

  // Verify founder Instagram-style public profile has HD DP (1080x1080), 12.2K followers, Verified blue tick, zero views, and zero email leakage.
  await page.goto("/u/engrtarundilwal");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("engrtarundilwal");
  await expect(page.getByText("Tarun Dilwal | AgenticEngr", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("12.2K", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/\bviews\b/i)).toHaveCount(0);
  await expect(page.getByLabel("Verified").first()).toBeVisible();
  await expect(page.getByText("engr.tarundilwal@gmail.com")).toHaveCount(0);
  await expect
    .poll(
      async () =>
        page
          .locator("main img[alt='Tarun Dilwal | AgenticEngr']")
          .first()
          .evaluate((el: HTMLImageElement) => (el.complete ? el.naturalWidth : 0)),
      { timeout: 15_000 },
    )
    .toBeGreaterThanOrEqual(1000);
  await page.screenshot({ path: testInfo.outputPath("founder-profile.png"), fullPage: true });

  // 4. Instagram-style Public Profile with inline Edit Profile modal:
  //    Desktop rail shows Write + @username DP; mobile topbar keeps only Write —
  //    the profile DP lives exactly once, in the bottom dock.
  await page.goto(`/u/${username}`);
  if (isDesktop) {
    const rail = page.getByLabel("Desktop navigation");
    await expect(rail.getByRole("link", { name: "Write" })).toBeVisible();
    await expect(rail.getByRole("link", { name: `@${username}` })).toBeVisible();
    const header = page.locator("header");
    await expect(header.getByRole("link", { name: "Write" })).toBeHidden();
  } else {
    const header = page.locator("header");
    await expect(header.getByRole("link", { name: "Write" })).toBeVisible();
    // No duplicate avatar in the topbar anymore; the dock carries the DP.
    await expect(
      header.getByRole("link", { name: `Open profile for Aarav Tester (@${username})` }),
    ).toHaveCount(0);
    await expect(header.getByText(`@${username}`, { exact: true })).toBeHidden();
    await expect(
      page
        .getByRole("navigation", { name: "Primary" })
        .getByRole("link", { name: `Profile (@${username})` }),
    ).toBeVisible();
  }

  await page.getByRole("button", { name: "Edit profile" }).click();
  const editDialog = page.getByRole("dialog", { name: "Edit profile and account settings" });
  await expect(editDialog).toBeVisible();
  await editDialog.getByLabel("About / Bio").fill("BCA semester 3 notes and solved SQL sheets.");
  await editDialog.getByLabel("GitHub", { exact: true }).fill("javascript:alert(1)");
  await editDialog.getByRole("button", { name: "Save profile" }).click();
  await expect(editDialog.getByText(/must be a valid http:\/\/ or https:\/\//i)).toBeVisible();

  await editDialog.getByLabel("Username").fill(nextUsername);
  await expect(editDialog.getByText("Available")).toBeVisible();
  await editDialog.getByLabel("GitHub", { exact: true }).fill("https://github.com/engrtarundilwal");
  await editDialog.getByRole("button", { name: "Add link" }).click();
  await editDialog.getByLabel("Custom link 1 label").fill("Portfolio");
  await editDialog.getByLabel("Custom link 1 URL").fill("https://blackstudy.pages.dev");
  await editDialog.getByRole("button", { name: "Save profile" }).click();
  await expect(page).toHaveURL(new RegExp(`/u/${nextUsername}`));

  // Verify DP upload endpoint enforces valid signatures and rejects non-images.
  // page.request does not add an Origin header the way a browser fetch does, so
  // send it explicitly; the route intentionally rejects origin-less uploads.
  const origin = new URL(page.url()).origin;
  const badUpload = await page.request.post("/api/media/upload", {
    headers: { origin },
    multipart: {
      purpose: "avatar",
      file: { name: "bad.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg></svg>") },
    },
  });
  expect(badUpload.status()).toBe(400);

  const okDpUpload = await page.request.post("/api/media/upload", {
    headers: { origin },
    multipart: {
      purpose: "avatar",
      file: { name: "dp.png", mimeType: "image/png", buffer: TINY_PNG },
    },
  });
  expect(okDpUpload.status()).toBe(201);

  await page.goto(`/u/${nextUsername}`);
  // The owner sees the account switcher where a visitor sees the public h1.
  await expect(
    page.getByRole("button", { name: `Switch account, currently @${nextUsername}` }),
  ).toBeVisible();
  // Old local runs leave users with the same display name behind hidden tabs
  // and collab cards; only the visible profile header counts.
  await expect(
    page.getByText("Aarav Tester", { exact: true }).filter({ visible: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByText("BCA semester 3 notes").filter({ visible: true }).first(),
  ).toBeVisible();
  await expect(page.getByRole("tab", { name: /Articles/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: /Reposts/ })).toBeVisible();
  // Owner tabs have no About entry; the About panel opens from the icon button.
  await page.getByRole("button", { name: "About this profile" }).click();
  await expect(page.getByText("Publishing totals")).toBeVisible();
  await expect(page.getByRole("link", { name: /Portfolio/ })).toBeVisible();
  await page.getByRole("tab", { name: /Articles/ }).click();
  await page.screenshot({ path: testInfo.outputPath("creator-profile.png"), fullPage: true });

  // 5. Write draft with GIF upload + Markdown table + 2 headings + code block -> verify reading UX (ToC + Copy + Author bio + Series).
  await page.goto("/write");
  await page.getByLabel("Article title").fill(title);
  await page.getByText(/Advanced options/).click();
  await page.getByLabel("Series title").fill("DBMS Mastery Series");
  await page.getByLabel("Part number").fill("1");
  await page.getByLabel(/Hashtags/).fill("dbms, notes");

  // A cover is mandatory for submission, so upload one before writing the body.
  const coverUploadPromise = page.waitForResponse((res) =>
    res.url().includes("/api/media/upload"),
  );
  await page.getByLabel("Upload cover image or GIF").setInputFiles({
    name: "demo-cover.gif",
    mimeType: "image/gif",
    buffer: TINY_GIF,
  });
  const coverUploadRes = await coverUploadPromise;
  expect(coverUploadRes.status()).toBe(201);
  // The cover manager renders previews with empty alt text, so assert on the
  // generated image inside the manager instead of a decorative alt label.
  await expect(page.locator("[data-cover-manager] img").first()).toBeVisible();

  const uploadPromise = page.waitForResponse((res) => res.url().includes("/api/media/upload"));
  await page.getByLabel("Upload article image or GIF").setInputFiles({
    name: "demo-diagram.gif",
    mimeType: "image/gif",
    buffer: TINY_GIF,
  });
  const uploadRes = await uploadPromise;
  expect(uploadRes.status()).toBe(201);
  // waitForResponse resolves before the editor inserts the uploaded markdown,
  // so wait for the textarea to carry the image before appending body text.
  await expect(page.locator("#article-content")).toHaveValue(/demo-diagram/);

  const currentBody = await page.locator("#article-content").inputValue();
  await page
    .locator("#article-content")
    .fill(
      `${currentBody}\n## Normalisation Overview\nRead [MDN Web Docs](https://developer.mozilla.org).\n\n| Form | Rule |\n| --- | --- |\n| 1NF | Atomic cells |\n\n## Key SQL Snippet\n\`\`\`sql\nSELECT name FROM students;\n\`\`\`\n`,
    );

  await page.waitForTimeout(1400);
  await page.getByRole("button", { name: "Save draft" }).click();
  // Two parallel workers share one dev server; the create action can queue
  // behind autosave and D1 writes, so allow more than the 10s default.
  await expect(page).toHaveURL(/\/articles\/dbms-guide-/, { timeout: 60_000 });
  const articleUrl = page.url();
  const slug = new URL(articleUrl).pathname.split("/").pop()!;

  // Verify reading view components: Series navigation, ToC, syntax code block Copy button, About the author card.
  const seriesNavigation = page.getByRole("region", { name: "Article series navigation" });
  await expect(seriesNavigation).toBeVisible();
  await expect(seriesNavigation.locator("summary")).toContainText("Series · DBMS Mastery Series");
  await expect(seriesNavigation.getByRole("link", { name: /DBMS Guide/ })).toBeHidden();
  await expect(page.getByRole("button", { name: "Copy code snippet" })).toBeVisible();
  await expect(page.getByRole("region", { name: "About the author" })).toBeVisible();
  if (isDesktop) {
    await expect(page.getByRole("complementary", { name: "On this page" })).toBeVisible();
  } else {
    await expect(page.getByText(/In this article/)).toBeVisible();
  }
  await page.screenshot({ path: testInfo.outputPath("article-reading.png"), fullPage: true });

  // Draft must not be visible publicly to logged-out visitors or in sitemap.
  const anonContext = await page.context().browser()!.newContext({
    baseURL: testInfo.project.use.baseURL,
  });
  const anonPage = await anonContext.newPage();
  const draftCheck = await anonPage.goto(`/articles/${slug}`);
  // (site)/loading.tsx streams the site shell before the page resolves, so
  // Next documents notFound() as a soft 404 in that case: HTTP 200 + noindex
  // + the not-found boundary. The invariants that matter are that the draft
  // is never served and never indexable; a hard 404 is required when Next can
  // produce one.
  expect([200, 404]).toContain(draftCheck?.status());
  if (draftCheck?.status() === 200) {
    // Streaming can emit the noindex tag twice (shell + not-found boundary),
    // so assert presence rather than an exact document-level count.
    await expect(
      anonPage.locator('meta[name="robots"][content="noindex"]').first(),
    ).toBeAttached();
    await expect(
      anonPage.locator('meta[name="next-error"][content="not-found"]').first(),
    ).toBeAttached();
    expect(await anonPage.content()).not.toContain(title);
  }
  const sitemapText = await (await anonPage.request.get("/sitemap.xml")).text();
  expect(sitemapText).not.toContain(slug);

  // 6. Submit first article -> enters pending review (author sees pending banner; still hidden from anon).
  await page.getByRole("link", { name: "Edit article" }).click();
  // The editor's server-rendered startedAt starts the honeypot clock. Wait for
  // the edit form itself, then clear the 1.2s minimum; a fixed wait after the
  // click can elapse while the dev server is still compiling the route.
  await expect(page.getByLabel("Article title")).toHaveValue(title);
  await page.waitForTimeout(1400);
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page).toHaveURL(`/articles/${slug}`);
  await expect(page.getByText(/Submitted for admin moderation/)).toBeVisible();

  // Delete cleanup directly from the owner studio list. The old Archive tab is
  // gone, but the delete action still redirects with the legacy query string.
  await page.goto(`/u/${nextUsername}`);
  await expect(page.getByText(title)).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).first().click();
  await expect(page).toHaveURL(new RegExp(`/u/${nextUsername}\\?tab=archive&deleted=1`));
  await expect(page.getByText("Article deleted.")).toBeVisible();

  // 7. Phone signup + reduced motion fallback check.
  const phoneContext = await page.context().browser()!.newContext({
    baseURL: testInfo.project.use.baseURL,
    reducedMotion: "reduce",
  });
  const phonePage = await phoneContext.newPage();
  const phoneUsername = `ph_${unique}`.slice(0, 26);

  await phonePage.goto("/signup");
  await expect(phonePage.locator(".dot-grid")).toBeVisible();
  const phoneSignupPane = phonePage.locator(".auth-pane--up");
  await phoneSignupPane.getByLabel("Gmail or phone").fill(phoneDigits);
  await expect(phoneSignupPane.getByLabel("Gmail for verification & alerts")).toBeVisible();

  const phoneGmail = `${phoneUsername}@gmail.com`;
  seedLocalVerifiedUser({
    name: "Phone Student",
    username: phoneUsername,
    email: phoneGmail,
    phone: `+91${phoneDigits}`,
    password,
  });
  await phonePage.goto("/login?next=/write");
  const phoneLoginPane = phonePage.locator(".auth-pane--in");
  await phoneLoginPane.getByLabel("Gmail, phone or username").fill(phoneDigits);
  await phoneLoginPane.getByLabel("Password", { exact: true }).fill(password);
  await phoneLoginPane.getByRole("button", { name: "Sign in" }).click();
  await expect(phonePage).toHaveURL(/^https?:\/\/[^/]+\/write$/, { timeout: 25_000 });
  await expect(phonePage.getByLabel("Article title")).toBeVisible({ timeout: 20_000 });

  // 8. Real Follow toggle + Alerts/Following management directly on creator profile (/dashboard redirects cleanly too).
  await phonePage.goto(`/u/${nextUsername}`);
  await phonePage.getByRole("button", { name: "Follow" }).click();
  await expect(phonePage.getByRole("button", { name: "Following" })).toBeVisible();
  await phonePage.goto("/dashboard?tab=notifications");
  await expect(phonePage).toHaveURL(new RegExp(`/u/${phoneUsername}\\?tab=alerts`));
  await expect(phonePage.getByRole("heading", { name: /Following \(1\)/ })).toBeVisible();
  await expect(phonePage.getByRole("button", { name: /Gmail alerts: On/ })).toBeVisible();

  await anonContext.close();
  await phoneContext.close();
});
