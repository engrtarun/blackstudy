import type { CatalogResource } from "@/db/queries";
import type { Subject } from "@/db/schema";

const SYNONYM_GROUPS: string[][] = [
  ["dbms", "database management systems", "database", "sql", "normalisation", "normalization"],
  ["bcnf", "3nf", "2nf", "1nf", "normalisation", "normalization", "functional dependency"],
  ["os", "operating systems", "ostep", "scheduling", "deadlock", "semaphore"],
  ["cn", "computer networks", "osi", "tcp", "ip", "subnetting"],
  ["dsa", "data structures", "algorithms", "trees", "graphs", "linked list"],
  ["oop", "object oriented programming", "c++", "java", "inheritance"],
  ["se", "software engineering", "sdlc", "agile", "waterfall"],
  ["pyq", "previous year paper", "question paper", "sample paper", "marking scheme"],
  ["ai", "artificial intelligence", "machine learning", "ml"],
  ["maths", "mathematics", "calculus", "matrices", "determinants", "probability"],
  ["cs", "computer science", "python"],
];

const SYNONYM_LOOKUP = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  for (const term of group) {
    const others = group.filter((t) => t !== term);
    const existing = SYNONYM_LOOKUP.get(term) ?? [];
    SYNONYM_LOOKUP.set(term, [...new Set([...existing, ...others])]);
  }
}

/**
 * Expands user queries with academic acronyms and domain synonyms without
 * mutating the original displayed query string.
 */
export function expandSearchTerms(query: string): {
  primary: string;
  tokens: string[];
  synonyms: string[];
} {
  const primary = query.trim().toLowerCase();
  const rawTokens = primary
    .split(/[^a-z0-9+.]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  const synonyms = new Set<string>();
  if (SYNONYM_LOOKUP.has(primary)) {
    for (const s of SYNONYM_LOOKUP.get(primary) ?? []) synonyms.add(s);
  }
  for (const token of rawTokens) {
    for (const s of SYNONYM_LOOKUP.get(token) ?? []) {
      synonyms.add(s);
    }
  }

  return {
    primary,
    tokens: [...new Set(rawTokens)],
    synonyms: [...synonyms].slice(0, 8),
  };
}

/**
 * Returns synonym expansions only when the whole trimmed query matches an
 * academic acronym or canonical concept key, keeping multi-word subject titles
 * precise during SQL D1 filtering.
 */
export function lookupExactSynonyms(query: string): string[] {
  const primary = query.trim().toLowerCase();
  if (!primary) return [];
  return [...new Set(SYNONYM_LOOKUP.get(primary) ?? [])].slice(0, 4);
}

const VERIFICATION_WEIGHT: Record<string, number> = {
  academically_verified: 28,
  source_verified: 20,
  link_verified: 10,
  pending: 0,
  needs_review: -8,
  broken: -40,
  archived: -40,
};

/**
 * Computes weighted academic relevance score for ranking D1 LIKE candidates
 * cleanly without requiring an external vector database.
 */
export function scoreResourceRelevance(resource: CatalogResource, query: string): number {
  const { primary, tokens, synonyms } = expandSearchTerms(query);
  if (!primary) return 0;

  let score = 0;
  const title = resource.title.toLowerCase();
  const desc = resource.description.toLowerCase();
  const code = resource.subject.code.toLowerCase();
  const subjectName = resource.subject.name.toLowerCase();
  const chapter = (resource.chapter ?? "").toLowerCase();
  const topic = (resource.topic ?? "").toLowerCase();
  const tagsJoined = resource.tags.join(" ").toLowerCase();

  if (code === primary || resource.slug === primary) score += 110;
  else if (code.includes(primary) || subjectName.includes(primary)) score += 45;

  if (title === primary) score += 95;
  else if (title.startsWith(primary)) score += 65;
  else if (title.includes(primary)) score += 48;

  if (topic.includes(primary) || chapter.includes(primary)) score += 26;
  if (tagsJoined.includes(primary)) score += 24;
  if (desc.includes(primary)) score += 14;

  for (const token of tokens) {
    if (title.includes(token)) score += 16;
    if (subjectName.includes(token) || code.includes(token)) score += 12;
    if (tagsJoined.includes(token) || topic.includes(token)) score += 10;
  }

  for (const syn of synonyms) {
    if (title.includes(syn) || subjectName.includes(syn) || tagsJoined.includes(syn)) {
      score += 14;
      break;
    }
  }

  score += VERIFICATION_WEIGHT[resource.verificationStatus] ?? 0;
  if (resource.featured) score += 12;
  if (resource.linkStatus === "working") score += 6;
  if (resource.linkStatus === "unavailable") score -= 25;

  return score;
}

export function rankResourcesByRelevance(
  items: CatalogResource[],
  query: string,
): CatalogResource[] {
  if (!query.trim()) return items;
  return [...items].sort((a, b) => {
    const diff = scoreResourceRelevance(b, query) - scoreResourceRelevance(a, query);
    if (diff !== 0) return diff;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function rankSubjectsByRelevance<T extends Pick<Subject, "name" | "code" | "description" | "programme" | "slug">>(
  items: T[],
  query: string,
): T[] {
  const { primary, tokens, synonyms } = expandSearchTerms(query);
  if (!primary) return items;

  const scoreOf = (s: T) => {
    const code = s.code.toLowerCase();
    const name = s.name.toLowerCase();
    const desc = s.description.toLowerCase();
    let score = 0;
    if (code === primary || s.slug === primary) score += 120;
    if (name === primary) score += 95;
    else if (name.startsWith(primary)) score += 65;
    else if (name.includes(primary)) score += 45;
    if (desc.includes(primary)) score += 15;
    for (const token of tokens) {
      if (name.includes(token) || code.includes(token)) score += 15;
    }
    for (const syn of synonyms) {
      if (name.includes(syn) || desc.includes(syn)) {
        score += 12;
        break;
      }
    }
    return score;
  };

  return [...items].sort((a, b) => scoreOf(b) - scoreOf(a));
}
