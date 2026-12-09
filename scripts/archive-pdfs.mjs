#!/usr/bin/env node
/**
 * Archive approved contribution PDFs from D1 into the blackstudy-pdfs repo.
 *
 * Lifecycle of a contributed file (docs/cdn-sync.md section 7):
 *   staged   - uploaded, lives as base64 in media_uploads.data_base64 (<= 1 MiB)
 *   archived - pushed to blackstudy-pdfs, fetched back, SHA-256 compared;
 *              only then is the D1 blob cleared and `url` pointed at jsDelivr
 *
 * The /api/media/<id> route already serves `url` with a 302 whenever the blob
 * is empty, so every existing link keeps working with no route change and no
 * deploy. Nothing is ever deleted on the strength of a push exit code: the
 * file must round-trip from GitHub and match the original bytes first.
 *
 * Usage:
 *   bun run sync:pdfs              archive -> verify -> clear blobs -> push
 *   bun run sync:pdfs -- --check   report the plan; writes nothing, pushes nothing
 *
 * Naming follows blackstudy-pdfs/README.md: subjects/<slug>/<kebab-case>.pdf,
 * one folder per subject, ASCII, no history rewrites. A filename collision
 * with different content gets a deterministic -<sha8> suffix instead of an
 * overwrite.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { purgeChanged } from "./lib/purge.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pdfRepo = resolve(root, process.env.PDF_REPO_PATH || "../blackstudy-cdn/blackstudy-pdfs");
const check = process.argv.includes("--check");
const DB_NAME = "blackstudy";
const RAW_BASE = "https://raw.githubusercontent.com/blackstudy/blackstudy-pdfs/main";
const CDN_BASE = "https://cdn.jsdelivr.net/gh/blackstudy/blackstudy-pdfs@main";

if (!existsSync(join(pdfRepo, ".git"))) {
  console.error(`PDF repo not found at ${pdfRepo}`);
  console.error("Clone it first, or set PDF_REPO_PATH to its location.");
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

/** One D1 query (SELECT or a single UPDATE), returned as a row array. */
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

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

/**
 * kebab-case ASCII filename per blackstudy-pdfs/README.md rule 3: no spaces,
 * brackets or non-ASCII - they become %XX in the URL everyone shares.
 */
function kebabPdfName(filename) {
  const base = String(filename || "").replace(/\\/g, "/").split("/").pop() || "";
  const stem = base.replace(/\.pdf$/i, "");
  const kebab = stem
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, "") // drop accents and anything non-ASCII
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${kebab || "file"}.pdf`;
}

/**
 * Approved contributions whose uploaded file is still a D1 blob.
 *
 * MIN(subject_slug) makes the path deterministic when the same media row is
 * referenced by two contributions: alphabetically first subject wins, every
 * run, forever. Anything not published never appears here - the same bar the
 * site's approval flow uses.
 */
const ARCHIVE_SQL = `
  SELECT m.id, m.filename, m.data_base64, length(m.data_base64) AS b64_len,
         MIN(s.slug) AS subject_slug
  FROM contributions c
  JOIN media_uploads m ON m.id = c.file_media_id OR m.id = c.solution_media_id
  LEFT JOIN subjects s ON s.id = c.subject_id
  WHERE c.status = 'approved'
    AND m.mime_type = 'application/pdf'
    AND m.data_base64 <> ''
  GROUP BY m.id
  ORDER BY m.id
`;

console.log("reading D1 (read-only SELECT) ...");
const rows = query(ARCHIVE_SQL);
console.log(`approved PDFs still stored in D1: ${rows.length}`);
if (rows.length === 0) {
  console.log("nothing to archive - D1 and blackstudy-pdfs are in step");
  process.exit(0);
}

// Plan first: name, collision handling, destination. No writes yet.
const plan = [];
const skipped = [];
for (const row of rows) {
  if (!row.subject_slug) {
    // The README layout is subjects/<slug>/ - a file with no subject has no
    // honest place to live. Keep the blob and say so rather than guess.
    skipped.push(`${row.id} (${row.filename}): approved contribution has no subject slug`);
    continue;
  }
  const bytes = Buffer.from(row.data_base64, "base64");
  if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
    skipped.push(`${row.id} (${row.filename}): content is not a PDF despite the mime type`);
    continue;
  }
  const digest = sha256(bytes);
  let rel = `subjects/${row.subject_slug}/${kebabPdfName(row.filename)}`;
  const dest = join(pdfRepo, rel);
  if (existsSync(dest) && sha256(readFileSync(dest)) !== digest) {
    // Never overwrite a different file: same rule as README hard rule 2, but
    // for content that was never ours. The suffix is content-derived, so a
    // retry lands on the same name.
    const stem = rel.replace(/\.pdf$/i, "");
    rel = `${stem}-${digest.slice(0, 8)}.pdf`;
  }
  plan.push({ row, bytes, digest, rel });
}

for (const note of skipped) console.warn(`skip: ${note}`);
console.log(`to archive: ${plan.length}, skipped: ${skipped.length}`);

if (check) {
  for (const p of plan) console.log(`  would write ${p.rel} (${p.bytes.length} bytes)`);
  console.log("--check: nothing written, nothing pushed, no D1 row touched");
  process.exit(0);
}

if (plan.length === 0) {
  console.log("no archivable files - nothing to do");
  process.exit(0);
}

// Write files (only where content differs).
const written = [];
for (const p of plan) {
  const dest = join(pdfRepo, p.rel);
  const previous = existsSync(dest) ? readFileSync(dest) : null;
  if (!previous || sha256(previous) !== p.digest) {
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, p.bytes);
    written.push(p.rel);
  }
}

if (written.length > 0) console.log(`wrote ${written.length} file(s)`);

// Commit when this run wrote files OR a previous run left them behind after
// a failed push - otherwise the local-only file would be skipped forever
// (already exists -> no write -> no commit) while GitHub never gets it.
const dirty = spawnSync("git", ["status", "--porcelain"], { cwd: pdfRepo, encoding: "utf8" });
if (dirty.status !== 0) throw new Error("git status failed");
if (dirty.stdout.trim()) {
  console.log("committing ...");
  run("git", ["add", "-A"], pdfRepo);
  // Count from the index: a leftover from a failed push is committed here too,
  // and "wrote 0, committed 3" is exactly the story the log should tell.
  const staged = spawnSync("git", ["diff", "--cached", "--name-only"], {
    cwd: pdfRepo,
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
      `Archive ${staged.length} PDF(s) from D1`,
      "-m",
      "Generated by scripts/archive-pdfs.mjs after admin approval. The D1 blob is cleared only after this content is fetched back from GitHub and its SHA-256 matches.",
    ],
    pdfRepo,
  );
  run("git", ["push"], pdfRepo);
  console.log("pushed to blackstudy-pdfs");
  // Readers get the new bytes (or a404 for a replaced file) now, not in 12h.
  await purgeChanged("blackstudy-pdfs", staged);
} else {
  console.log("repo already holds every file - skipping commit");
}

// Verify by round-trip BEFORE touching D1: fetch from GitHub itself, not from
// the local working tree, because a push that "succeeded" but does not
// round-trip is exactly the failure that must not delete an original.
let archived = 0;
let failed = 0;
for (const p of plan) {
  const url = `${RAW_BASE}/${p.rel}`;
  const res = spawnSync(process.execPath, ["-e", "fetch(process.argv[1]).then(r=>r.arrayBuffer()).then(b=>process.stdout.write(Buffer.from(b).toString('base64'))).catch(e=>{console.error(e.message);process.exit(1)})", url], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (res.status !== 0) {
    console.error(`FAIL fetch ${p.rel}: ${(res.stderr || "").trim()}`);
    failed += 1;
    continue;
  }
  const fetched = Buffer.from(res.stdout.trim(), "base64");
  if (sha256(fetched) !== p.digest) {
    console.error(`FAIL sha mismatch ${p.rel}: blob stays in D1, will retry next run`);
    failed += 1;
    continue;
  }
  // Conditional on the exact byte length we verified: if anything rewrote the
  // row between read and clear, the condition fails and the blob survives.
  const cdnUrl = `${CDN_BASE}/${p.rel}`;
  const sql = `UPDATE media_uploads SET data_base64 = '', url = '${cdnUrl}' WHERE id = '${p.row.id}' AND length(data_base64) = ${p.row.b64_len}`;
  query(sql);
  console.log(`archived ${p.rel} -> ${cdnUrl}`);
  archived += 1;
}

console.log(`done: archived ${archived}, failed ${failed}, skipped ${skipped.length}`);
// A failure must be visible to CI: blobs stay safe, but the run is not "green
// and silent" either.
process.exit(failed > 0 ? 1 : 0);
