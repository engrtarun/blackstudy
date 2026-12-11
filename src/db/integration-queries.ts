import "server-only";
import { and, asc, eq, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { integrations } from "@/db/schema";

export type IntegrationKind = "mcp" | "api" | "plugin" | "webhook";
export type IntegrationRow = typeof integrations.$inferSelect;

export const INTEGRATION_KINDS: IntegrationKind[] = ["mcp", "api", "plugin", "webhook"];

export function isIntegrationKind(value: string): value is IntegrationKind {
  return (INTEGRATION_KINDS as string[]).includes(value);
}

export async function listIntegrations({
  kind,
  query,
}: {
  kind?: IntegrationKind;
  query?: string;
} = {}) {
  const db = await getDb();
  const conditions: SQL[] = [];
  if (kind) conditions.push(eq(integrations.kind, kind));
  if (query) {
    // Plain substring match, case-insensitive. No LIKE wildcards, so a name
    // containing % or _ is searched literally instead of matching everything.
    const search = or(
      sql`instr(lower(${integrations.name}), lower(${query})) > 0`,
      sql`instr(lower(${integrations.endpoint}), lower(${query})) > 0`,
    );
    if (search) conditions.push(search);
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined;
  return db
    .select()
    .from(integrations)
    .where(where)
    .orderBy(asc(integrations.kind), asc(integrations.name));
}

export async function getIntegration(id: string) {
  const db = await getDb();
  const [row] = await db.select().from(integrations).where(eq(integrations.id, id)).limit(1);
  return row ?? null;
}

export async function integrationCounts(): Promise<Record<IntegrationKind | "all", number>> {
  const db = await getDb();
  const rows = await db
    .select({ kind: integrations.kind, count: sql<number>`count(*)` })
    .from(integrations)
    .groupBy(integrations.kind);
  const counts: Record<IntegrationKind | "all", number> = {
    all: 0,
    mcp: 0,
    api: 0,
    plugin: 0,
    webhook: 0,
  };
  for (const row of rows) {
    const total = Number(row.count);
    counts[row.kind] = total;
    counts.all += total;
  }
  return counts;
}
