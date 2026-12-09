import "server-only";
import { and, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { articleCollaborators, users } from "@/db/schema";
import { MAX_ARTICLE_COAUTHORS } from "@/lib/validation/articles";

export type ResolvedCollaborator = {
  id: string;
  username: string;
  name: string;
};

type ResolveResult =
  | { ok: true; collaborators: ResolvedCollaborator[] }
  | { ok: false; message: string };

const USERNAME_RE = /^[a-z0-9][a-z0-9_-]{2,29}$/i;

/**
 * Resolves a comma- or space-separated list of `@username` tokens against active
 * BlackStudy user accounts, enforcing the 4 co-author cap (5 total creators).
 */
export async function resolveCollaboratorsFromInput({
  raw,
  leadAuthorId,
  leadAuthorUsername,
  strict = true,
}: {
  raw?: string | null;
  leadAuthorId: string;
  leadAuthorUsername: string;
  strict?: boolean;
}): Promise<ResolveResult> {
  const input = (raw ?? "").trim();
  if (!input) {
    return { ok: true, collaborators: [] };
  }

  const tokens = input
    .split(/[\s,]+/)
    .map((part) => part.replace(/^@+/, "").trim().toLowerCase())
    .filter(Boolean);

  const uniqueHandles: string[] = [];
  const seen = new Set<string>();
  const leadLower = leadAuthorUsername.toLowerCase();

  for (const token of tokens) {
    if (!USERNAME_RE.test(token)) {
      if (strict) {
        return {
          ok: false,
          message: `"@${token}" is not a valid BlackStudy username. Separate usernames with commas.`,
        };
      }
      continue;
    }
    if (token === leadLower) continue;
    if (!seen.has(token)) {
      seen.add(token);
      uniqueHandles.push(token);
    }
  }

  if (uniqueHandles.length === 0) {
    return { ok: true, collaborators: [] };
  }

  if (uniqueHandles.length > MAX_ARTICLE_COAUTHORS) {
    return {
      ok: false,
      message: `Choose up to ${MAX_ARTICLE_COAUTHORS} co-authors (${MAX_ARTICLE_COAUTHORS + 1} collaborators total including you).`,
    };
  }

  const db = await getDb();
  const handleSqlList = sql.join(
    uniqueHandles.map((handle) => sql`${handle}`),
    sql`, `,
  );

  const matched = await db
    .select({
      id: users.id,
      username: users.username,
      name: users.name,
    })
    .from(users)
    .where(and(ne(users.id, leadAuthorId), ne(users.role, "banned"), sql`lower(${users.username}) IN (${handleSqlList})`));

  const byLower = new Map(matched.map((u) => [u.username.toLowerCase(), u]));
  const ordered: ResolvedCollaborator[] = [];

  for (const handle of uniqueHandles) {
    const user = byLower.get(handle);
    if (!user) {
      if (strict) {
        return {
          ok: false,
          message: `@${handle} was not found as an active BlackStudy account.`,
        };
      }
      continue;
    }
    ordered.push(user);
  }

  return { ok: true, collaborators: ordered.slice(0, MAX_ARTICLE_COAUTHORS) };
}

/**
 * Replaces the ordered co-author rows for an article and returns any previously
 * linked collaborator usernames so profile caches can be revalidated.
 */
export async function syncArticleCollaborators({
  articleId,
  collaborators,
  now,
}: {
  articleId: string;
  collaborators: ResolvedCollaborator[];
  now: string;
}): Promise<string[]> {
  const db = await getDb();

  const existingRows = await db
    .select({ username: users.username })
    .from(articleCollaborators)
    .innerJoin(users, sql`${articleCollaborators.userId} = ${users.id}`)
    .where(sql`${articleCollaborators.articleId} = ${articleId}`);

  await db
    .delete(articleCollaborators)
    .where(sql`${articleCollaborators.articleId} = ${articleId}`);

  if (collaborators.length > 0) {
    await db.insert(articleCollaborators).values(
      collaborators.map((collab, idx) => ({
        id: crypto.randomUUID(),
        articleId,
        userId: collab.id,
        role: "coauthor",
        position: idx + 1,
        createdAt: now,
      })),
    );
  }

  return Array.from(
    new Set([...existingRows.map((r) => r.username), ...collaborators.map((c) => c.username)]),
  );
}
