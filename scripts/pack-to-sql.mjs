// Turn a Tanya article pack into local D1 SQL.
//
//   bun scripts/pack-to-sql.mjs docs/examples/<slug>.pack.json --status published
//   bun scripts/pack-to-sql.mjs docs/examples/<slug>.pack.json --status scheduled --at 2026-12-08T01:30:00.000Z
//
// The pack is the contract between the writing pipeline and the database. This
// script is deliberately dumb: it never invents a field, never rewrites content,
// and refuses a pack that is not publishable when a live or scheduled insert is
// asked for. That keeps the 07:00 job from shipping a draft the gates rejected.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const packPath = args.find((value) => !value.startsWith("--"));
if (!packPath) {
  console.error(
    "Usage: bun scripts/pack-to-sql.mjs <pack.json> [--status draft|published|scheduled] [--at <UTC ISO>] [--base-url http://localhost:3000] [--out file.sql] [--preview] [--allow-past]",
  );
  process.exit(1);
}

function arg(name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : fallback;
}

const status = arg("--status", "draft");
if (!["draft", "published", "scheduled"].includes(status)) {
  console.error(`Unknown status "${status}". Use draft, published or scheduled.`);
  process.exit(1);
}
// Local-only escape hatch: a draft can be shown on localhost before the gates
// pass, but the caller has to say --preview out loud. The production path never
// passes this flag, so a rejected pack still cannot ship.
const preview = args.includes("--preview");
// Catch-up escape hatch: a missed daily slot is inserted as status=scheduled
// with its nominal (past) slot time so the deployed Cloudflare cron flips it
// immediately, keeping IndexNow, follower notifications and revalidation
// identical to an on-time publish. Publishable + cover checks still apply.
const allowPast = args.includes("--allow-past");

const pack = JSON.parse(readFileSync(packPath, "utf8"));
const baseUrl = arg("--base-url", "http://localhost:3000").replace(/\/$/, "");
const outPath = arg("--out", join(".cache", "publish", `${pack.slug}.sql`));

if (!pack.slug || !pack.title || !pack.content) {
  console.error("Pack is missing slug, title or content.");
  process.exit(1);
}

const intendedLive = status === "published" || status === "scheduled";
// A cover is mandatory in the product, not just in the editor. A pack without
// one would publish a blank card that the cron can never repair.
if (intendedLive && !pack.coverImageUrl) {
  console.error(`Refusing to ${status === "scheduled" ? "schedule" : "publish"}: pack has no coverImageUrl.`);
  process.exit(1);
}
if (intendedLive && pack.publishable === false && !preview) {
  console.error(`Refusing to ${status === "scheduled" ? "schedule" : "publish"}: pack.publishable is false.`);
  for (const failure of pack.gates?.failures ?? []) console.error(`  - ${failure}`);
  process.exit(1);
}
if (preview && pack.publishable === false) {
  console.warn("PREVIEW ONLY: pack.publishable is false. This insert must never run against production.");
  for (const failure of pack.gates?.failures ?? []) console.warn(`  - ${failure}`);
}

const scheduledForRaw = status === "scheduled" ? arg("--at", pack.publishAt ?? "") : "";
if (status === "scheduled") {
  const when = Date.parse(scheduledForRaw);
  if (!Number.isFinite(when)) {
    console.error("Scheduled insert needs --at <UTC ISO> (or pack.publishAt).");
    process.exit(1);
  }
  if (when < Date.now() + 60_000 && !preview && !allowPast) {
    console.error(
      "Scheduled time must be in the future. Use --status published for an immediate insert, or --allow-past for a missed-slot catch-up.",
    );
    process.exit(1);
  }
}

const now = new Date().toISOString();
const quote = (value) => String(value ?? "").replace(/\u0000/g, "").replace(/'/g, "''");
const nullable = (value) => (value === null || value === undefined || value === "" ? "NULL" : `'${quote(value)}'`);

const tags = JSON.stringify(pack.tags ?? []);
const canonical = `${baseUrl}/articles/${pack.slug}`;
const publishedAt = status === "published" ? `'${now}'` : "NULL";
const scheduledFor = status === "scheduled" ? `'${new Date(scheduledForRaw).toISOString()}'` : "NULL";
const theme = pack.theme ?? "auto";
const accent = pack.accent ?? "auto";

const sql = `-- ${pack.title}
-- Generated from ${packPath} at ${now}
-- status=${status}, publishable=${pack.publishable ?? "unknown"}

DELETE FROM articles WHERE slug = '${quote(pack.slug)}';

INSERT INTO articles (
  id, slug, author_id, subject_id, title, summary, cover_image_url,
  cover_image_credit, cover_color, content, content_json, tags, seo_title, meta_description,
  canonical_url, view_count, status, published_at, scheduled_for, theme, accent,
  theme_hex, accent_hex, created_at, updated_at
)
SELECT
  '${quote(pack.id ?? `${now.slice(0, 10)}-${pack.slug}`)}',
  '${quote(pack.slug)}',
  id,
  NULL,
  '${quote(pack.title)}',
  '${quote(pack.summary)}',
  ${nullable(pack.coverImageUrl)},
  ${nullable(pack.coverImageCredit)},
  ${nullable(pack.coverColor)},
  '${quote(pack.content)}',
  NULL,
  '${quote(tags)}',
  ${nullable(pack.seoTitle)},
  ${nullable(pack.metaDescription)},
  '${quote(canonical)}',
  0,
  '${status}',
  ${publishedAt},
  ${scheduledFor},
  '${quote(theme)}',
  '${quote(accent)}',
  ${nullable(pack.themeHex)},
  ${nullable(pack.accentHex)},
  '${now}',
  '${now}'
FROM users
WHERE username = '${quote(pack.authorUsername ?? "tanyagupta")}';

SELECT changes() AS inserted;
`;

mkdirSync(join(outPath, ".."), { recursive: true });
writeFileSync(outPath, sql, "utf8");

console.log(`Wrote ${outPath}`);
console.log(`${status} | ${pack.title}`);
console.log(`${baseUrl}/articles/${pack.slug}`);
if (scheduledForRaw) console.log(`goes live: ${new Date(scheduledForRaw).toISOString()}`);
console.log(`${pack.content.split(/\s+/).filter(Boolean).length} words, ${pack.gates?.images ?? "?"} images, publishable=${pack.publishable ?? "unknown"}`);
