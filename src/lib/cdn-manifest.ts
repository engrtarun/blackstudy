import "server-only";

/**
 * Reads subject manifests from the public blackstudy-resources CDN so the
 * subject page does not have to read every resource row out of D1.
 *
 * D1 stays the source of truth: this is a read-only cache of a generated
 * artifact (see docs/cdn-sync.md). Anything unexpected here returns null and
 * the caller falls back to the D1 query it already had, so a slow, stale or
 * broken CDN can never take the page down — it can only make it no better than
 * it was before.
 *
 * Mirrors schema/subject-manifest.schema.json in blackstudy-resources.
 */

export type CdnManifestResource = {
  id: string;
  slug: string;
  kind: "note" | "paper" | "video" | "resource";
  title: string;
  description: string;
  url: string | null;
  youtubeId: string | null;
  channel: string | null;
  chapter: string | null;
  topic: string | null;
  syllabusUnitId: string | null;
  tags: string[];
  difficulty: "beginner" | "intermediate" | "advanced" | null;
  featured: boolean;
  status: "published" | "pending" | "rejected";
  contributor: string;
  verification:
    | "pending"
    | "link_verified"
    | "source_verified"
    | "academically_verified"
    | "needs_review"
    | "broken"
    | "archived";
  lastVerifiedAt: string | null;
  licence: string | null;
  copyrightStatus:
    | "open_licence"
    | "fair_reference"
    | "official_link_only"
    | "permission_granted"
    | "unknown";
  linkStatus: "unknown" | "working" | "redirected" | "unavailable";
  linkCheckedAt: string | null;
  sourcePublisher: string | null;
  sourceInstitution: string | null;
  sourceAuthor: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CdnSubjectManifest = {
  schemaVersion: 1;
  slug: string;
  name: string;
  code: string;
  programme: string;
  university: string | null;
  semester: number;
  academicYear: string | null;
  description: string;
  syllabusUrl: string | null;
  updatedAt: string;
  resources: CdnManifestResource[];
  // The schema also carries the subject's id, indexable, indexingStatus and
  // createdAt. They are deliberately not modelled here: nothing on the subject
  // page reads them, and requiring them in the shape check would send every
  // render back to D1 for as long as jsDelivr serves a pre-upgrade manifest.
  // The catalog index below does model them, because it cannot do its job
  // without them.
};

/**
 * One row of index/subjects.json — a full `subjects` row plus its published
 * resource count. This is what the /subjects directory and the course pages
 * render, so it has to be the same shape D1 would have handed back.
 */
export type CdnSubjectIndexEntry = {
  id: string;
  slug: string;
  name: string;
  code: string;
  programme: string;
  university: string | null;
  semester: number;
  academicYear: string | null;
  description: string;
  syllabusUrl: string | null;
  indexable: boolean;
  indexingStatus: "indexable" | "noindex" | "temporarily_unavailable" | "not_eligible";
  createdAt: string;
  resourceCount: number;
  updatedAt: string;
};

export type CdnSubjectIndex = {
  schemaVersion: 1;
  /** Max of every subject and resource stamp at export time; see the guard. */
  contentUpdatedAt: string | null;
  subjectCount: number;
  resourceCount: number;
  subjects: CdnSubjectIndexEntry[];
};

const DEFAULT_BASE = "https://cdn.jsdelivr.net/gh/blackstudy/blackstudy-resources@main";

function baseUrl(): string {
  return (process.env.CDN_MANIFEST_BASE?.trim() || DEFAULT_BASE).replace(/\/+$/, "");
}

/** A cold CDN fetch must never cost more than the D1 fallback it replaces. */
const FETCH_TIMEOUT_MS = 2_500;
/** Repeat renders inside one Worker isolate reuse the answer. */
const CACHE_TTL_MS = 120_000;
/**
 * After a network failure, skip the CDN for a minute rather than adding a
 * timeout to every subject page while it is down. A 404 does not arm this:
 * that just means the subject has not been exported yet.
 */
const COOLDOWN_MS = 60_000;

type Entry = { at: number; manifest: CdnSubjectManifest | null };

const cache = new Map<string, Entry>();
let cooldownUntil = 0;

function isUsable(value: unknown, slug: string): value is CdnSubjectManifest {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<CdnSubjectManifest>;
  if (candidate.schemaVersion !== 1 || candidate.slug !== slug) return false;
  if (!Array.isArray(candidate.resources)) return false;
  // A manifest that is structurally wrong is worse than no manifest: reject it
  // whole rather than rendering half a page of undefined fields.
  return candidate.resources.every(
    (r) =>
      !!r &&
      typeof r.id === "string" &&
      r.id.length > 0 &&
      typeof r.slug === "string" &&
      r.slug.length > 0 &&
      typeof r.title === "string" &&
      r.title.length > 0 &&
      typeof r.kind === "string" &&
      typeof r.description === "string" &&
      typeof r.createdAt === "string",
  );
}

/**
 * Returns the manifest for a subject, or null when the CDN cannot be used and
 * the caller should read D1 instead.
 */
export async function fetchSubjectManifest(slug: string): Promise<CdnSubjectManifest | null> {
  const now = Date.now();
  if (now < cooldownUntil) return null;

  const hit = cache.get(slug);
  if (hit && now - hit.at < CACHE_TTL_MS) return hit.manifest;

  try {
    const response = await fetch(`${baseUrl()}/subjects/${encodeURIComponent(slug)}.json`, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (response.status === 404) {
      cache.set(slug, { at: Date.now(), manifest: null });
      return null;
    }
    if (!response.ok) throw new Error(`unexpected HTTP ${response.status}`);

    const manifest = (await response.json()) as unknown;
    if (!isUsable(manifest, slug)) throw new Error("manifest failed its shape check");

    cache.set(slug, { at: Date.now(), manifest });
    return manifest;
  } catch {
    // Deliberately not cached: after the cooldown the next render retries.
    cooldownUntil = Date.now() + COOLDOWN_MS;
    return null;
  }
}

let indexCache: { at: number; index: CdnSubjectIndex | null } = { at: 0, index: null };

function isIndexUsable(value: unknown): value is CdnSubjectIndex {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<CdnSubjectIndex>;
  if (candidate.schemaVersion !== 1) return false;
  if (typeof candidate.subjectCount !== "number" || !Array.isArray(candidate.subjects)) return false;
  // The count is derived from the array when the index is built, so a mismatch
  // means the file was hand-edited or truncated mid-download.
  if (candidate.subjects.length !== candidate.subjectCount) return false;
  if (typeof candidate.contentUpdatedAt !== "string" && candidate.contentUpdatedAt !== null) {
    return false;
  }
  return candidate.subjects.every(
    (s) =>
      !!s &&
      typeof s.id === "string" &&
      s.id.length > 0 &&
      typeof s.slug === "string" &&
      s.slug.length > 0 &&
      typeof s.name === "string" &&
      s.name.length > 0 &&
      typeof s.code === "string" &&
      typeof s.programme === "string" &&
      typeof s.semester === "number" &&
      typeof s.description === "string" &&
      typeof s.indexable === "boolean" &&
      typeof s.indexingStatus === "string" &&
      typeof s.createdAt === "string" &&
      typeof s.updatedAt === "string" &&
      typeof s.resourceCount === "number",
  );
}

/**
 * Returns the whole-catalog index, or null when the CDN cannot be used and the
 * caller should run its D1 query instead. Shares the cooldown with
 * `fetchSubjectManifest`: one outage, one skip.
 */
export async function fetchSubjectIndex(): Promise<CdnSubjectIndex | null> {
  const now = Date.now();
  if (now < cooldownUntil) return null;
  if (indexCache.at && now - indexCache.at < CACHE_TTL_MS) return indexCache.index;

  try {
    const response = await fetch(`${baseUrl()}/index/subjects.json`, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (response.status === 404) {
      indexCache = { at: Date.now(), index: null };
      return null;
    }
    if (!response.ok) throw new Error(`unexpected HTTP ${response.status}`);

    const index = (await response.json()) as unknown;
    if (!isIndexUsable(index)) throw new Error("index failed its shape check");

    indexCache = { at: Date.now(), index };
    return index;
  } catch {
    cooldownUntil = Date.now() + COOLDOWN_MS;
    return null;
  }
}
