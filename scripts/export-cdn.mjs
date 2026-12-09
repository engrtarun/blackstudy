#!/usr/bin/env node
/**
 * Export published content from D1 into the blackstudy-resources CDN repo.
 *
 * Two lanes, one script:
 *   subjects/<slug>.json  manifests the site reads back through jsDelivr
 *   articles/<slug>.md    archive of published articles - nothing reads it
 *                         back; it exists so an approval is durably saved
 *
 * D1 is the only place a human writes; this script is the only thing that
 * writes to the repo. See docs/cdn-sync.md for the full pipeline and the
 * rules it enforces (orphan deletion, idempotency, validation gate).
 *
 * Usage:
 *   bun run sync:cdn              generate -> validate -> commit -> push
 *   bun run sync:cdn -- --check   generate and fail on drift; pushes nothing
 *
 * Reads D1 with a read-only SELECT over `wrangler d1 execute --remote`.
 * No secrets: pushing uses the SSH key already configured for github.com.
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cdnRepo = resolve(root, process.env.CDN_REPO_PATH || "../blackstudy-cdn/blackstudy-resources");
const subjectsDir = join(cdnRepo, "subjects");
const articlesDir = join(cdnRepo, "articles");
const check = process.argv.includes("--check");
// The archive links back to the live page; default to the production origin
// because this script never runs against localhost.
const siteBase = (process.env.NEXT_PUBLIC_SITE_URL || "https://blackstudy.pages.dev").replace(
  /\/+$/,
  "",
);
const DB_NAME = "blackstudy";

if (!existsSync(join(cdnRepo, ".git"))) {
  console.error(`CDN repo not found at ${cdnRepo}`);
  console.error("Clone it first, or set CDN_REPO_PATH to its location.");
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
    // wrangler occasionally prefixes stdout with a notice; the JSON array is last.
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

const toBool = (v) => v === 1 || v === true || v === "1";
const nullable = (v) => (v === null || v === undefined || v === "" ? null : v);

function mapResource(r) {
  return {
    id: r.id,
    slug: r.slug,
    kind: r.kind,
    title: r.title,
    description: r.description,
    url: nullable(r.external_url),
    youtubeId: nullable(r.youtube_id),
    channel: nullable(r.channel),
    chapter: nullable(r.chapter),
    topic: nullable(r.topic),
    syllabusUnitId: nullable(r.syllabus_unit_id),
    tags: parseTags(r.tags),
    difficulty: nullable(r.difficulty),
    featured: toBool(r.featured),
    status: r.status,
    contributor: r.contributor_name,
    verification: r.verification_status,
    lastVerifiedAt: nullable(r.last_verified_at),
    licence: nullable(r.licence),
    copyrightStatus: r.copyright_status,
    linkStatus: r.link_status,
    linkCheckedAt: nullable(r.link_checked_at),
    sourcePublisher: nullable(r.source_publisher),
    sourceInstitution: nullable(r.source_institution),
    sourceAuthor: nullable(r.source_author),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// Every column of `subjects`: the manifest's subject object mirrors the row,
// so a page that reads a manifest gets the same shape it would get from D1.
const SUBJECT_SQL = `
  SELECT id, slug, name, code, programme, university, semester,
         academic_year, description, syllabus_url, indexable,
         indexing_status, created_at, updated_at
  FROM subjects
  ORDER BY programme, semester, name
`;

const RESOURCE_SQL = `
  SELECT id, slug, kind, title, description, subject_id, chapter, topic, tags,
         external_url, youtube_id, channel, difficulty, featured,
         syllabus_unit_id, contributor_name, status, verification_status,
         last_verified_at, licence, copyright_status, source_publisher,
         source_institution, source_author, link_status, link_checked_at,
         created_at, updated_at
  FROM resources
  WHERE status = 'published'
  ORDER BY slug
`;

// The same bar the site's own reader uses (getArticleBySlug: anything that is
// not `published` is invisible to everyone but its author). Drafts, pending,
// scheduled and rejected articles must never reach a public repo.
const ARTICLE_SQL = `
  SELECT a.slug, a.title, a.summary, a.content, a.tags,
         a.cover_image_url, a.cover_image_credit,
         a.series_slug, a.series_title, a.series_order,
         a.published_at, a.updated_at,
         u.name AS author_name, u.username AS author_username,
         s.slug AS subject_slug
  FROM articles a
  JOIN users u ON u.id = a.author_id
  LEFT JOIN subjects s ON s.id = a.subject_id
  WHERE a.status = 'published'
  ORDER BY a.slug
`;

/** One published article as a markdown file with YAML frontmatter. */
function renderArticle(a) {
  // A slug becomes a filename: refuse anything that is not URL-safe rather
  // than write a path with separators into the repo.
  if (!/^[a-z0-9][a-z0-9-]*$/.test(a.slug)) {
    throw new Error(`article slug is not filename-safe: ${JSON.stringify(a.slug)}`);
  }
  const lines = ["---"];
  // JSON strings are valid YAML double-quoted scalars, so any title or
  // summary containing quotes or newlines stays parseable.
  const str = (v) => JSON.stringify(v);
  const put = (key, value) => lines.push(`${key}: ${typeof value === "number" ? value : str(value)}`);
  put("title", a.title);
  put("slug", a.slug);
  put("url", `${siteBase}/articles/${a.slug}`);
  put("author", a.author_name);
  put("authorUsername", a.author_username);
  if (a.summary) put("summary", a.summary);
  if (a.subject_slug) put("subject", a.subject_slug);
  const tags = parseTags(a.tags);
  if (tags.length > 0) lines.push(`tags: [${tags.map(str).join(", ")}]`);
  if (a.cover_image_url) put("cover", a.cover_image_url);
  if (a.cover_image_credit) put("coverCredit", a.cover_image_credit);
  if (a.series_slug) put("seriesSlug", a.series_slug);
  if (a.series_title) put("seriesTitle", a.series_title);
  if (typeof a.series_order === "number") put("seriesOrder", a.series_order);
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

console.log("reading D1 (read-only SELECT) ...");
const subjectRows = query(SUBJECT_SQL);
const resourceRows = query(RESOURCE_SQL);
const articleRows = query(ARTICLE_SQL);

const resourcesBySubject = new Map();
for (const row of resourceRows) {
  const list = resourcesBySubject.get(row.subject_id) ?? [];
  list.push(row);
  resourcesBySubject.set(row.subject_id, list);
}

const manifests = subjectRows.map((s) => {
  const resources = (resourcesBySubject.get(s.id) ?? [])
    .slice()
    .sort((a, b) => a.slug.localeCompare(b.slug));

  // Content-derived, never `new Date()` — an unchanged D1 tree must produce an
  // unchanged git tree, or every run creates a commit.
  const stamps = [s.updated_at, ...resources.map((r) => r.updated_at)]
    .filter((v) => typeof v === "string" && v.length > 0)
    .sort();
  const updatedAt = stamps.at(-1) ?? "1970-01-01T00:00:00.000Z";

  return {
    schemaVersion: 1,
    id: s.id,
    slug: s.slug,
    name: s.name,
    code: s.code,
    programme: s.programme,
    university: nullable(s.university),
    semester: s.semester,
    academicYear: nullable(s.academic_year),
    description: s.description,
    syllabusUrl: nullable(s.syllabus_url),
    indexable: toBool(s.indexable),
    indexingStatus: s.indexing_status,
    createdAt: s.created_at,
    updatedAt,
    resources: resources.map(mapResource),
  };
});

const keep = new Set(manifests.map((m) => `${m.slug}.json`));
mkdirSync(subjectsDir, { recursive: true });

const updated = [];
for (const manifest of manifests) {
  const file = join(subjectsDir, `${manifest.slug}.json`);
  const next = `${JSON.stringify(manifest, null, 2)}\n`;
  const previous = existsSync(file) ? readFileSync(file, "utf8") : null;
  if (previous !== next) {
    writeFileSync(file, next, "utf8");
    updated.push(manifest.slug);
  }
}

// Deletions only reach the CDN this way: a subject removed from D1 must have
// its manifest removed here, or it stays live forever.
const removed = [];
for (const file of readdirSync(subjectsDir)) {
  if (!file.endsWith(".json") || file.startsWith("_")) continue;
  if (!keep.has(file)) {
    rmSync(join(subjectsDir, file));
    removed.push(file);
  }
}

// Same rule for the article archive: unpublishing or deleting an article must
// remove its file, or the repo keeps serving a markdown copy of content that
// is no longer live.
const keepArticles = new Set(articleRows.map((a) => `${a.slug}.md`));
mkdirSync(articlesDir, { recursive: true });
const updatedArticles = [];
for (const article of articleRows) {
  const file = join(articlesDir, `${article.slug}.md`);
  const next = renderArticle(article);
  const previous = existsSync(file) ? readFileSync(file, "utf8") : null;
  if (previous !== next) {
    writeFileSync(file, next, "utf8");
    updatedArticles.push(article.slug);
  }
}
const removedArticles = [];
for (const file of readdirSync(articlesDir)) {
  if (!file.endsWith(".md") || file.startsWith("_")) continue;
  if (!keepArticles.has(file)) {
    rmSync(join(articlesDir, file));
    removedArticles.push(file);
  }
}

console.log(`subjects: ${manifests.length}, published resources: ${resourceRows.length}`);
console.log(`updated: ${updated.length}, removed: ${removed.length}`);
console.log(
  `articles: ${articleRows.length} published, updated: ${updatedArticles.length}, removed: ${removedArticles.length}`,
);

console.log("validating ...");
run(process.execPath, ["scripts/validate.mjs"], cdnRepo);
run(process.execPath, ["scripts/build-index.mjs"], cdnRepo);

const dirty = spawnSync("git", ["status", "--porcelain"], { cwd: cdnRepo, encoding: "utf8" });
if (dirty.status !== 0) throw new Error("git status failed");
if (!dirty.stdout.trim()) {
  console.log("no changes - CDN repo already matches D1");
  process.exit(0);
}

if (check) {
  console.error("\ndrift detected - CDN repo does not match D1:");
  process.stderr.write(dirty.stdout);
  console.error("Run `bun run sync:cdn` to regenerate and push.");
  process.exit(1);
}

console.log("committing ...");
run("git", ["add", "-A"], cdnRepo);
// Count from the index, not from this run's in-memory diff: a previous --check
// may already have written the files, and "0 updated" next to 33 changed files
// is a lie future readers have to untangle.
const staged = spawnSync("git", ["diff", "--cached", "--name-only"], {
  cwd: cdnRepo,
  encoding: "utf8",
})
  .stdout.trim()
  .split("\n")
  .filter(Boolean);
const manifestChanges = staged.filter((f) => f.startsWith("subjects/")).length;
const articleChanges = staged.filter((f) => f.startsWith("articles/")).length;
run(
  "git",
  [
    "commit",
    "-m",
    `Sync from D1 (${manifestChanges} manifests, ${articleChanges} articles, ${staged.length} files)`,
    "-m",
    `Generated by scripts/export-cdn.mjs. Do not edit manifests or articles by hand.`,
  ],
  cdnRepo,
);
run("git", ["push"], cdnRepo);
console.log("pushed to blackstudy-resources");
