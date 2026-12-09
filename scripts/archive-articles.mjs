#!/usr/bin/env node
/**
 * Archive published articles from D1 into the blackstudy-articles repo.
 *
 * This lane moved out of export-cdn.mjs when the archive got its own repo:
 * one script per target repository, the same rule the PDF lane follows.
 * D1 is the only place a human writes; this script is the only thing that
 * writes to the repo. Nothing on the site reads the result back — it is an
 * archive, not a serving path (the article pages still render from D1).
 *
 * Compared with the manifest export this lane is purely additive: the D1 row
 * is never cleared or rewritten, so there is nothing to verify-before-delete.
 * A failed push throws and exits non-zero; the next run retries.
 *
 * Usage:
 *   bun run sync:articles              generate -> commit -> push
 *   bun run sync:articles -- --check   generate and fail on drift; pushes nothing
 *
 * Naming and rules: blackstudy-articles/README.md (written by hand, kept in
 * sync with this script). Design notes: docs/cdn-sync.md section 8.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { purgeChanged } from "./lib/purge.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const articlesRepo = resolve(
  root,
  process.env.ARTICLES_REPO_PATH || "../blackstudy-cdn/blackstudy-articles",
);
const check = process.argv.includes("--check");
const DB_NAME = "blackstudy";
// The archive links back to the live page; default to the production origin
// because this script never runs against localhost.
const siteBase = (process.env.NEXT_PUBLIC_SITE_URL || "https://blackstudy.pages.dev").replace(
  /\/+$/,
  "",
);

if (!existsSync(join(articlesRepo, ".git"))) {
  console.error(`Articles repo not found at ${articlesRepo}`);
  console.error("Clone it first, or set ARTICLES_REPO_PATH to its location.");
  process.exit(1);
}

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
 * The same bar the site's own reader uses (getArticleBySlug: anything that is
 * not `published` is invisible to everyone but its author). Drafts, pending,
 * scheduled and rejected articles must never reach a public repo.
 *
 * Deliberately NOT selected: viewCount and other engagement counters — they
 * change without the content changing and would turn every sync into a commit
 * (idempotency rule in docs/cdn-sync.md).
 */
const ARTICLE_SQL = `
  SELECT a.id, a.slug, a.title, a.summary, a.content, a.tags,
         a.cover_image_url, a.cover_image_credit, a.cover_gallery_json,
         a.seo_title, a.meta_description, a.canonical_url,
         a.series_slug, a.series_title, a.series_order,
         a.created_at, a.published_at, a.updated_at,
         u.name AS author_name, u.username AS author_username,
         s.slug AS subject_slug
  FROM articles a
  JOIN users u ON u.id = a.author_id
  LEFT JOIN subjects s ON s.id = a.subject_id
  WHERE a.status = 'published'
  ORDER BY a.slug
`;

// Co-authors in a separate query: group_concat order is not guaranteed by
// SQLite, and a frontmatter list that reshuffles between runs would break
// byte-identical idempotency. position makes the order explicit.
const COLLAB_SQL = `
  SELECT ac.article_id, u.name AS name, ac.position
  FROM article_collaborators ac
  JOIN users u ON u.id = ac.user_id
  ORDER BY ac.article_id, ac.position
`;

/** One published article as a markdown file with YAML frontmatter. */
function renderArticle(a, collaborators) {
  // A slug becomes a filename: refuse anything that is not URL-safe rather
  // than write a path with separators into the repo.
  if (!/^[a-z0-9][a-z0-9-]*$/.test(a.slug)) {
    throw new Error(`article slug is not filename-safe: ${JSON.stringify(a.slug)}`);
  }
  const lines = ["---"];
  // JSON strings are valid YAML double-quoted scalars, so any title or
  // summary containing quotes or newlines stays parseable.
  const str = (v) => JSON.stringify(v);
  const put = (key, value) =>
    lines.push(`${key}: ${typeof value === "number" ? value : str(value)}`);
  put("id", a.id);
  put("title", a.title);
  put("slug", a.slug);
  put("url", `${siteBase}/articles/${a.slug}`);
  put("author", a.author_name);
  put("authorUsername", a.author_username);
  if (collaborators.length > 0) {
    lines.push(`collaborators: [${collaborators.map(str).join(", ")}]`);
  }
  if (a.summary) put("summary", a.summary);
  if (a.subject_slug) put("subject", a.subject_slug);
  const tags = parseTags(a.tags);
  if (tags.length > 0) lines.push(`tags: [${tags.map(str).join(", ")}]`);
  if (a.seo_title) put("seoTitle", a.seo_title);
  if (a.meta_description) put("metaDescription", a.meta_description);
  if (a.canonical_url) put("canonical", a.canonical_url);
  if (a.cover_image_url) {
    // D1 stores site-relative paths ("/subjects/x.jpg"); an archive read
    // outside the site needs the full URL to mean anything.
    put(
      "cover",
      a.cover_image_url.startsWith("/") ? `${siteBase}${a.cover_image_url}` : a.cover_image_url,
    );
  }
  if (a.cover_image_credit) put("coverCredit", a.cover_image_credit);
  const covers = parseTags(a.cover_gallery_json);
  if (covers.length > 0) {
    lines.push(
      `covers: [${covers
        .map((c) => str(c.startsWith("/") ? `${siteBase}${c}` : c))
        .join(", ")}]`,
    );
  }
  if (a.series_slug) put("seriesSlug", a.series_slug);
  if (a.series_title) put("seriesTitle", a.series_title);
  if (typeof a.series_order === "number") put("seriesOrder", a.series_order);
  if (a.created_at) put("createdAt", a.created_at);
  if (a.published_at) put("publishedAt", a.published_at);
  // Content-derived, never `new Date()`: an unchanged article must produce a
  // byte-identical file or every run creates a commit (idempotency rule).
  if (a.updated_at) put("updatedAt", a.updated_at);
  // Normalise line endings and trailing blank lines so the same D1 row always
  // renders the same bytes on any machine.
  const body = (a.content ?? "").replace(/\r\n/g, "\n").replace(/\s+$/, "");
  lines.push("---", "", body, "");
  return `${lines.join("\n")}\n`;
}

/** The README table between the BEGIN/END markers, newest first. */
function renderIndex(articles) {
  const rows = articles
    .slice()
    .sort((a, b) => {
      const byDate = String(b.published_at ?? "").localeCompare(String(a.published_at ?? ""));
      return byDate !== 0 ? byDate : a.slug.localeCompare(b.slug);
    })
    .map((a) => {
      const date = (a.published_at ?? "").slice(0, 10) || "—";
      const subject = a.subject_slug || "—";
      return `| [${a.title}](${a.slug}.md) | ${a.author_name} | ${subject} | ${date} |`;
    });
  return ["| Article | Author | Subject | Published |", "|---|---|---|---|", ...rows].join("\n");
}

console.log("reading D1 (read-only SELECT) ...");
const articleRows = query(ARTICLE_SQL);
const collabRows = query(COLLAB_SQL);

const collabsByArticle = new Map();
for (const row of collabRows) {
  const list = collabsByArticle.get(row.article_id) ?? [];
  list.push(row.name);
  collabsByArticle.set(row.article_id, list);
}

console.log(`published articles: ${articleRows.length}`);

const keep = new Set(articleRows.map((a) => `${a.slug}.md`));
mkdirSync(articlesRepo, { recursive: true });

const updated = [];
for (const article of articleRows) {
  const file = join(articlesRepo, `${article.slug}.md`);
  const next = renderArticle(article, collabsByArticle.get(article.id) ?? []);
  const previous = existsSync(file) ? readFileSync(file, "utf8") : null;
  if (previous !== next) {
    writeFileSync(file, next, "utf8");
    updated.push(article.slug);
  }
}

// Deletions only reach the archive this way: an unpublished or deleted
// article must lose its file, or the repo keeps a copy of content that is no
// longer live. README.md is hand-written and never touched by the orphan pass.
const removed = [];
for (const file of readdirSync(articlesRepo)) {
  if (!file.endsWith(".md") || file.startsWith("_") || file === "README.md") continue;
  if (!keep.has(file)) {
    rmSync(join(articlesRepo, file));
    removed.push(file);
  }
}

// The index table inside the hand-written README, regenerated between the
// markers. The prose around it is the maintainer's; only this block is ours.
const readmePath = join(articlesRepo, "README.md");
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
    renderIndex(articleRows) +
    "\n\n" +
    readme.slice(endAt);
  if (next !== readme) writeFileSync(readmePath, next, "utf8");
}

console.log(`updated: ${updated.length}, removed: ${removed.length}`);

const dirty = spawnSync("git", ["status", "--porcelain"], {
  cwd: articlesRepo,
  encoding: "utf8",
});
if (dirty.status !== 0) throw new Error("git status failed");
if (!dirty.stdout.trim()) {
  console.log("no changes - article archive already matches D1");
  process.exit(0);
}

if (check) {
  console.error("\ndrift detected - article archive does not match D1:");
  process.stderr.write(dirty.stdout);
  console.error("Run `bun run sync:articles` to regenerate and push.");
  process.exit(1);
}

console.log("committing ...");
run("git", ["add", "-A"], articlesRepo);
// Count from the index, not from this run's in-memory diff: a previous --check
// may already have written the files, and "0 updated" next to 5 changed files
// is a lie future readers have to untangle.
const staged = spawnSync("git", ["diff", "--cached", "--name-only"], {
  cwd: articlesRepo,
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
    `Sync ${staged.length} article file(s) from D1`,
    "-m",
    "Generated by scripts/archive-articles.mjs. Do not edit article files by hand - D1 is the only place a human writes.",
  ],
  articlesRepo,
);
run("git", ["push"], articlesRepo);
console.log("pushed to blackstudy-articles");
// Keep the CDN copy of changed (or removed) articles in step with GitHub.
await purgeChanged("blackstudy-articles", staged);
