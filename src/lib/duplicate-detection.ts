import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { resources, subjects } from "@/db/schema";
import { youtubeId } from "@/lib/utils";

export interface DuplicateCandidate {
  id: string;
  slug: string;
  title: string;
  subjectId: string;
  subjectName: string | null;
  status: string;
  reason: "same_url" | "same_youtube" | "similar_title";
  similarity: number;
}

/** Strips tracking params, hash, and trailing slashes for exact URL canonical match. */
export function normalizeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    const cleanParams = new URLSearchParams();
    const dropKeys = new Set([
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "fbclid",
      "gclid",
      "si",
      "feature",
    ]);
    for (const [k, v] of parsed.searchParams.entries()) {
      if (!dropKeys.has(k.toLowerCase())) cleanParams.set(k, v);
    }
    const qs = cleanParams.toString();
    const path = parsed.pathname.replace(/\/+$/, "") || "/";
    return `${parsed.protocol.toLowerCase()}//${parsed.hostname.toLowerCase().replace(/^www\./, "")}${path}${qs ? `?${qs}` : ""}`;
  } catch {
    return null;
  }
}

function tokenSet(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 2),
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Finds probable duplicate resources (#30) by canonical URL, YouTube video ID,
 * or normalized title similarity before publication or moderation approval.
 */
export async function findDuplicateResources(input: {
  excludeId?: string;
  title: string;
  externalUrl?: string | null;
  youtubeId?: string | null;
  subjectId?: string | null;
}): Promise<DuplicateCandidate[]> {
  const db = await getDb();
  const rows = await db
    .select({
      id: resources.id,
      slug: resources.slug,
      title: resources.title,
      subjectId: resources.subjectId,
      subjectName: subjects.name,
      externalUrl: resources.externalUrl,
      youtubeId: resources.youtubeId,
      status: resources.status,
    })
    .from(resources)
    .leftJoin(subjects, eq(resources.subjectId, subjects.id))
    .orderBy(desc(resources.createdAt))
    .limit(400);

  const normalizedUrl = normalizeExternalUrl(input.externalUrl);
  const targetYt = input.youtubeId || youtubeId(input.externalUrl ?? null);
  const inputTokens = tokenSet(input.title);

  const matches: DuplicateCandidate[] = [];
  for (const row of rows) {
    if (input.excludeId && row.id === input.excludeId) continue;

    const rowUrl = normalizeExternalUrl(row.externalUrl);
    if (normalizedUrl && rowUrl && normalizedUrl === rowUrl) {
      matches.push({
        id: row.id,
        slug: row.slug,
        title: row.title,
        subjectId: row.subjectId,
        subjectName: row.subjectName,
        status: row.status,
        reason: "same_url",
        similarity: 1,
      });
      continue;
    }

    if (targetYt && row.youtubeId && targetYt === row.youtubeId) {
      matches.push({
        id: row.id,
        slug: row.slug,
        title: row.title,
        subjectId: row.subjectId,
        subjectName: row.subjectName,
        status: row.status,
        reason: "same_youtube",
        similarity: 0.98,
      });
      continue;
    }

    if (input.subjectId && row.subjectId !== input.subjectId) continue;
    const sim = jaccardSimilarity(inputTokens, tokenSet(row.title));
    if (sim >= 0.72) {
      matches.push({
        id: row.id,
        slug: row.slug,
        title: row.title,
        subjectId: row.subjectId,
        subjectName: row.subjectName,
        status: row.status,
        reason: "similar_title",
        similarity: Number(sim.toFixed(2)),
      });
    }
  }

  return matches.sort((a, b) => b.similarity - a.similarity).slice(0, 5);
}
