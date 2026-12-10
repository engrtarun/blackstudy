#!/usr/bin/env node
/**
 * Archive published ebooks from D1 into the blackstudy-ebooksHUB repo.
 *
 * The ebooks feature has not shipped yet - there is no `ebooks` table in D1
 * today - so this lane is built ahead of it from the articles experience
 * (docs/cdn-sync.md section 9): the first published ebook should need no new
 * script, no new workflow step and no new repo.
 *
 * Until that table exists the script reads `sqlite_master` once and exits 0
 * with a note. A scheduled workflow that fails every six hours for a feature
 * nobody built would train everyone to ignore red runs.
 *
 * Same contract as the articles lane: D1 is the only place a human writes,
 * this script is the only thing that writes to the repo, and nothing on the
 * site reads the result back. Purely additive - no D1 write-back, so a failed
 * push costs archive freshness only, never content.
 *
 * Usage:
 *   bun run sync:ebooks              generate -> commit -> push
 *   bun run sync:ebooks -- --check   generate and fail on drift; pushes nothing
 *
 * Naming and rules: blackstudy-ebooksHUB/README.md (written by hand, kept in
 * sync with this script). Design notes: docs/cdn-sync.md section 9.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ebooksRepo = resolve(
  root,
  process.env.EBOOKS_REPO_PATH || "../blackstudy-cdn/blackstudy-ebooksHUB",
);
const check = process.argv.includes("--check");
const DB_NAME = "blackstudy";
// The archive links back to the live page; default to the production origin
// because this script never runs against localhost.
const siteBase = (process.env.NEXT_PUBLIC_SITE_URL || "https://blackstudy.pages.dev").replace(
  /\/+$/,
  "",
);

/** Run a command, stream its output, and throw on a non-zero exit. */
function run(command, args, cwd) {
  const res = spawnSync(command, args, { cwd, encoding: "utf8" });
  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  if (res.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed with exit ${res.status}`);
  }
  return res.stdout;
}

const wranglerJs = join(root, "node_modules", "wrangler", "bin", "wrangler.js");

/** One read-only D1 query, returned as a row array. */
function query(sql) {
  if (!existsSync(wranglerJs)) {
    throw new Error(`wrangler is not installed at ${wranglerJs} - run \`bun install\` first.`);
  }
  // Invoke wrangler's JS entry directly: on Windows the .bin shim is an .exe
  // that spawnSync cannot launch without a shell, and enabling a shell would
  // re-parse the SQL (it contains quotes). Array args keep quoting intact.
  const res = spawnSync(
    process.execPath,
    [wranglerJs, "d1", "execute", DB_NAME, "--remote", "--json", "--command", sql],
    { cwd: root, encoding: "utf8", maxBuffer: 128 * 1024 * 1024 },
  );
  if (res.error) {
    throw new Error(`could not start wrangler: ${res.error.message}`);
  }
  if (res.status !== 0) {
    process.stderr.write(res.stderr || "");
    throw new Error(`wrangler d1 execute failed with exit ${res.status}`);
  }
  const text = (res.stdout || "").trim();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    const start = text.indexOf("[");
    if (start === -1) throw new Error(`Could not parse wrangler output:\n${text.slice(0, 500)}`);
    parsed = JSON.parse(text.slice(start));
  }
  return parsed?.[0]?.results ?? [];
}

const parseTags = (raw) => {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((t) => typeof t === "string") : [];
  } catch {
    return [];
  }
};

/**
 * The contract the ebooks feature must satisfy (adjust this script in the
 * same PR if the schema differs):
 *
 *   - table `ebooks` with id, slug, title, summary, content, tags, access,
 *     status, author_id, created_at, published_at, updated_at
 *   - `status = 'published'` is the same bar the site's own reader applies
 *     to articles: drafts and scheduled rows never leave D1.
 *   - `access = 'free'` is a budget rule, not a style rule: paid content
 *     must never reach a public repository, so the export selects it out
 *     rather than trusting a later filter.
 *
 * Deliberately NOT selected: read counts and other engagement counters -
 * they change without the content changing and would turn every sync into
 * a commit (idempotency rule).
 */
const EBOOK_SQL = `
  SELECT e.id, e.slug, e.title, e.summary, e.content, e.tags,
         e.created_at, e.published_at, e.updated_at,
         u.name AS author_name, u.username AS author_username
  FROM ebooks e
  JOIN users u ON u.id = e.author_id
  WHERE e.status = 'published' AND e.access = 'free'
  ORDER BY e.slug
`;

/** One published ebook as a markdown file with YAML frontmatter. */
function renderEbook(e) {
  // A slug becomes a filename: refuse anything that is not URL-safe rather
  // than write a path with separators into the repo.
  if (!/^[a-z0-9][a-z0-9-]*$/.test(e.slug)) {
    throw new Error(`ebook slug is not filename-safe: ${JSON.stringify(e.slug)}`);
  }
  const lines = ["---"];
  // JSON strings are valid YAML double-quoted scalars, so any title or
  // summary containing quotes or newlines stays parseable.
  const str = (v) => JSON.stringify(v);
  const put = (key, value) =>
    lines.push(`${key}: ${typeof value === "number" ? value : str(value)}`);
  put("id", e.id);
  put("title", e.title);
  put("slug", e.slug);
  put("url", `${siteBase}/ebooks/${e.slug}`);
  put("author", e.author_name);
  put("authorUsername", e.author_username);
  if (e.summary) put("summary", e.summary);
  const tags = parseTags(e.tags);
  if (tags.length > 0) lines.push(`tags: [${tags.map(str).join(", ")}]`);
  if (e.created_at) put("createdAt", e.created_at);
  if (e.published_at) put("publishedAt", e.published_at);
  // Content-derived, never `new Date()`: an unchanged ebook must produce a
  // byte-identical file or every run creates a commit (idempotency rule).
  if (e.updated_at) put("updatedAt", e.updated_at);
  // Normalise line endings and trailing blank lines so the same D1 row always
  // renders the same bytes on any machine.
  const body = (e.content ?? "").replace(/\r\n/g, "\n").replace(/\s+$/, "");
  lines.push("---", "", body, "");
  return `${lines.join("\n")}\n`;
}

/** The README table between the BEGIN/END markers, newest first. */
function renderIndex(ebooks) {
  const rows = ebooks
    .slice()
    .sort((a, b) => {
      const byDate = String(b.published_at ?? "").localeCompare(String(a.published_at ?? ""));
      return byDate !== 0 ? byDate : a.slug.localeCompare(b.slug);
    })
    .map((e) => {
      const date = (e.published_at ?? "").slice(0, 10) || "—";
      return `| [${e.title}](${e.slug}.md) | ${e.author_name} | ${date} |`;
    });
  return ["| Ebook | Author | Published |", "|---|---|---|", ...rows].join("\n");
}

console.log("reading D1 (read-only SELECT) ...");
// Feature check first: the common case today is "no ebooks table yet", and
// that path should not even need a clone of the archive repo.
const tableRows = query(
  "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'ebooks'",
);
if (tableRows.length === 0) {
  console.log("ebooks table not in this database yet - feature not shipped, nothing to sync.");
  process.exit(0);
}

if (!existsSync(join(ebooksRepo, ".git"))) {
  console.error(`Ebooks repo not found at ${ebooksRepo}`);
  console.error("Clone it first, or set EBOOKS_REPO_PATH to its location.");
  process.exit(1);
}

const ebookRows = query(EBOOK_SQL);
console.log(`published free ebooks: ${ebookRows.length}`);

const keep = new Set(ebookRows.map((e) => `${e.slug}.md`));
mkdirSync(ebooksRepo, { recursive: true });

const updated = [];
for (const ebook of ebookRows) {
  const file = join(ebooksRepo, `${ebook.slug}.md`);
  const next = renderEbook(ebook);
  const previous = existsSync(file) ? readFileSync(file, "utf8") : null;
  if (previous !== next) {
    writeFileSync(file, next, "utf8");
    updated.push(ebook.slug);
  }
}

// Deletions only reach the archive this way: an unpublished, re-priced or
// deleted ebook must lose its file, or the repo keeps a copy of content that
// is no longer live. README.md is hand-written and never touched by the
// orphan pass.
const removed = [];
for (const file of readdirSync(ebooksRepo)) {
  if (!file.endsWith(".md") || file.startsWith("_") || file === "README.md") continue;
  if (!keep.has(file)) {
    rmSync(join(ebooksRepo, file));
    removed.push(file);
  }
}

// The index table inside the hand-written README, regenerated between the
// markers. The prose around it is the maintainer's; only this block is ours.
const readmePath = join(ebooksRepo, "README.md");
const BEGIN = "<!-- BEGIN:INDEX -->";
const END = "<!-- END:INDEX -->";
if (existsSync(readmePath)) {
  const readme = readFileSync(readmePath, "utf8");
  const beginAt = readme.indexOf(BEGIN);
  const endAt = readme.indexOf(END);
  if (beginAt === -1 || endAt === -1 || endAt < beginAt) {
    throw new Error(`README.md is missing the ${BEGIN} / ${END} markers`);
  }
  const next =
    readme.slice(0, beginAt + BEGIN.length) +
    "\n\n" +
    renderIndex(ebookRows) +
    "\n\n" +
    readme.slice(endAt);
  if (next !== readme) writeFileSync(readmePath, next, "utf8");
}

console.log(`updated: ${updated.length}, removed: ${removed.length}`);

const dirty = spawnSync("git", ["status", "--porcelain"], {
  cwd: ebooksRepo,
  encoding: "utf8",
});
if (dirty.status !== 0) throw new Error("git status failed");
if (!dirty.stdout.trim()) {
  console.log("no changes - ebook archive already matches D1");
  process.exit(0);
}

if (check) {
  console.error("\ndrift detected - ebook archive does not match D1:");
  process.stderr.write(dirty.stdout);
  console.error("Run `bun run sync:ebooks` to regenerate and push.");
  process.exit(1);
}

console.log("committing ...");
run("git", ["add", "-A"], ebooksRepo);
// Count from the index, not from this run's in-memory diff: a previous --check
// may already have written the files, and "0 updated" next to 5 changed files
// is a lie future readers have to untangle.
const staged = spawnSync("git", ["diff", "--cached", "--name-only"], {
  cwd: ebooksRepo,
  encoding: "utf8",
})
  .stdout.trim()
  .split("\n")
  .filter(Boolean);
run(
  "git",
  [
    "commit",
    "-m",
    `Sync ${staged.length} ebook file(s) from D1`,
    "-m",
    "Generated by scripts/archive-ebooks.mjs. Do not edit ebook files by hand - D1 is the only place a human writes.",
  ],
  ebooksRepo,
);
run("git", ["push"], ebooksRepo);
console.log("pushed to blackstudy-ebooksHUB");
// No cache purge here on purpose: unlike the resources and PDF lanes, nothing
// serves this repo through jsDelivr yet. When something does, purge it the
// way purgeChanged does for blackstudy-articles.
