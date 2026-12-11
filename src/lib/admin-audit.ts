import "server-only";
import { and, desc, eq, gte, like, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { adminAuditLog } from "@/db/schema";
import { getClientIp, hashIp } from "@/lib/security";
import {
  cleanAuditReason,
  serializeAuditMetadata,
} from "@/lib/admin-audit-format";

export type AdminAuditEntry = {
  id: string;
  action: string;
  targetType: string;
  targetId: string | null;
  targetLabel: string | null;
  reason: string | null;
  metadata: string;
  ipHash: string | null;
  createdAt: string;
};

export type LogAdminActionInput = {
  action: string;
  targetType: string;
  targetId?: string | null;
  targetLabel?: string | null;
  reason?: string | null;
  metadata?: Record<string, unknown>;
};

/**
 * Append one privileged event. Returns false when the row could not be written;
 * callers that expose private content (diary views) must treat false as a hard
 * stop rather than silently serving the page.
 */
export async function logAdminAction(input: LogAdminActionInput): Promise<boolean> {
  try {
    const db = await getDb();
    let ipHash: string | null = null;
    try {
      ipHash = await hashIp(await getClientIp());
    } catch {
      ipHash = null;
    }

    await db.insert(adminAuditLog).values({
      id: crypto.randomUUID(),
      action: input.action.slice(0, 80),
      targetType: input.targetType.slice(0, 40),
      targetId: input.targetId?.slice(0, 120) ?? null,
      targetLabel: input.targetLabel?.slice(0, 160) ?? null,
      reason: cleanAuditReason(input.reason),
      metadata: serializeAuditMetadata(input.metadata),
      ipHash,
      createdAt: new Date().toISOString(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function listAdminAudit({
  action,
  targetType,
  targetId,
  days,
  limit = 100,
  offset = 0,
}: {
  action?: string;
  targetType?: string;
  targetId?: string;
  days?: number;
  limit?: number;
  offset?: number;
} = {}): Promise<{ items: AdminAuditEntry[]; total: number }> {
  const db = await getDb();
  const conditions: SQL[] = [];
  if (action) {
    const escaped = action.replace(/[%_]/g, (match) => `\\${match}`);
    conditions.push(like(adminAuditLog.action, `%${escaped}%`));
  }
  if (targetType) conditions.push(eq(adminAuditLog.targetType, targetType));
  if (targetId) conditions.push(eq(adminAuditLog.targetId, targetId));
  if (days && days > 0) {
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
    conditions.push(gte(adminAuditLog.createdAt, cutoff));
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, totalRow] = await Promise.all([
    db
      .select()
      .from(adminAuditLog)
      .where(where)
      .orderBy(desc(adminAuditLog.createdAt))
      .limit(Math.min(Math.max(limit, 1), 250))
      .offset(Math.max(offset, 0)),
    db.select({ count: sql<number>`count(*)` }).from(adminAuditLog).where(where),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      action: row.action,
      targetType: row.targetType,
      targetId: row.targetId,
      targetLabel: row.targetLabel,
      reason: row.reason,
      metadata: row.metadata,
      ipHash: row.ipHash,
      createdAt: row.createdAt,
    })),
    total: Number(totalRow[0]?.count ?? 0),
  };
}

export async function pruneAdminAudit(retentionDays = 180): Promise<number> {
  const db = await getDb();
  const cutoff = new Date(
    Date.now() - Math.max(30, retentionDays) * 24 * 60 * 60 * 1000,
  ).toISOString();
  const removed = await db
    .delete(adminAuditLog)
    .where(sql`${adminAuditLog.createdAt} < ${cutoff}`)
    .returning({ id: adminAuditLog.id });
  return removed.length;
}
