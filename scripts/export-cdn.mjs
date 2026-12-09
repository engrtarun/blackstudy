#!/usr/bin/env node
/**
 * Export published content from D1 into the blackstudy-resources CDN repo.
 *
 * D1 is the only place a human writes; this script is the only thing that
 * writes to the repo. See docs/cdn-sync.md for the full pipeline and the
 * rules it enforces (orphan deletion, idempotency, validation gate).
 * Sibling lanes have their own scripts: archive-articles.mjs,
 * archive-pdfs.mjs.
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
import { purgeChanged } from "./lib/purge.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cdnRepo = resolve(root, process.env.CDN_REPO_PATH || "../blackstudy-cdn/blackstudy-resources");
const subjectsDir = join(cdnRepo, "subjects");
const check = process.argv.includes("--check");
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

console.log("reading D1 (read-only SELECT) ...");
const subjectRows = query(SUBJECT_SQL);
const resourceRows = query(RESOURCE_SQL);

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

console.log(`subjects: ${manifests.length}, published resources: ${resourceRows.length}`);
console.log(`updated: ${updated.length}, removed: ${removed.length}`);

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
run(
  "git",
  [
    "commit",
    "-m",
    `Sync from D1 (${manifestChanges} manifests, ${staged.length} files)`,
    "-m",
    `Generated by scripts/export-cdn.mjs. Do not edit manifests by hand.`,
  ],
  cdnRepo,
);
run("git", ["push"], cdnRepo);
console.log("pushed to blackstudy-resources");
// Seconds instead of the 12-hour branch cache: whatever just changed (or was
// deleted — a purged path404s if the repo no longer has it) is what the next
// reader gets. Best-effort; a throttled purge only delays freshness.
await purgeChanged("blackstudy-resources", staged);
