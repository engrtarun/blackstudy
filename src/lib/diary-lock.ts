import "server-only";
import { cookies, headers } from "next/headers";
import { and, desc, eq, gt, inArray, isNotNull, isNull, lt, lte, ne, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  creatorAccessTokens,
  creatorOauthClients,
  diaryLockEvents,
  diaryLocks,
  diaryMcpGrants,
  userSessions,
} from "@/db/schema";
import {
  getCurrentSessionId,
  hashPassword,
  verifyPassword,
} from "@/lib/auth";
import {
  DIARY_AUTO_LOCK_DEFAULT_SECONDS,
  DIARY_LEAVE_COOKIE,
  DIARY_OPEN_COOKIE,
} from "@/lib/diary-auto-lock";
import {
  DIARY_FREE_TRIES,
  secondsUntil,
} from "@/lib/diary-pin";

export {
  cooldownForFailures,
  DIARY_FREE_TRIES,
  DIARY_PIN_LENGTH,
  lockClock,
  pinIssue,
  secondsUntil,
} from "@/lib/diary-pin";

/**
 * Safety window for the default "close the moment I leave" mode. The browser
 * normally sends an explicit leave signal, so this only covers a tab that
 * vanished without one (crashed browser, blocked script, offline beacon).
 */
export const DIARY_LEAVE_FALLBACK_MS = 5 * 60 * 1000;
/** An AI client may use one approved diary grant for ten minutes. */
export const DIARY_MCP_GRANT_TTL_MS = 10 * 60 * 1000;
export const DIARY_RECOVERY_TTL_MS = 15 * 60 * 1000;

export type DiaryLockEvent =
  | "pin_set"
  | "pin_changed"
  | "pin_removed"
  | "recovery_requested"
  | "recovery_completed"
  | "biometric_added"
  | "biometric_removed"
  | "grant_approved"
  | "grant_denied"
  | "auto_lock_changed"
  | "lockout"
  | "admin_reset";

export type DiaryLockState = {
  enabled: boolean;
  changedAt: string | null;
  failedAttempts: number;
  lockedUntil: string | null;
  lockedForSeconds: number;
  /** `0` means the book closes as soon as the reader leaves it. */
  autoLockSeconds: number;
};

export async function logDiaryLockEvent(
  userId: string,
  event: DiaryLockEvent,
  detail?: string,
) {
  const db = await getDb();
  await db
    .insert(diaryLockEvents)
    .values({
      id: crypto.randomUUID(),
      userId,
      event,
      detail: detail?.slice(0, 240) ?? null,
      createdAt: new Date().toISOString(),
    })
    .catch(() => undefined);
}

export async function getDiaryLockState(userId: string): Promise<DiaryLockState> {
  const db = await getDb();
  const [row] = await db
    .select({
      changedAt: diaryLocks.changedAt,
      failedAttempts: diaryLocks.failedAttempts,
      lockedUntil: diaryLocks.lockedUntil,
      autoLockSeconds: diaryLocks.autoLockSeconds,
    })
    .from(diaryLocks)
    .where(eq(diaryLocks.userId, userId))
    .limit(1);

  if (!row) {
    return {
      enabled: false,
      changedAt: null,
      failedAttempts: 0,
      lockedUntil: null,
      lockedForSeconds: 0,
      autoLockSeconds: DIARY_AUTO_LOCK_DEFAULT_SECONDS,
    };
  }

  return {
    enabled: true,
    changedAt: row.changedAt,
    failedAttempts: row.failedAttempts,
    lockedUntil: row.lockedUntil,
    lockedForSeconds: secondsUntil(row.lockedUntil),
    autoLockSeconds: row.autoLockSeconds,
  };
}

export async function isDiaryLockedForUser(userId: string): Promise<boolean> {
  const db = await getDb();
  const [row] = await db
    .select({ userId: diaryLocks.userId })
    .from(diaryLocks)
    .where(eq(diaryLocks.userId, userId))
    .limit(1);
  return Boolean(row);
}

/**
 * A separate gate from sign-in: a live session still needs the PIN. The
 * deadline lives on the session row, so signing out or revoking a device also
 * closes the book there.
 */
export async function isDiaryUnlockedForSession(userId: string): Promise<boolean> {
  const sessionId = await getCurrentSessionId();
  if (!sessionId) return false;

  const db = await getDb();
  const [row] = await db
    .select({ unlockedUntil: userSessions.diaryUnlockedUntil })
    .from(userSessions)
    .where(
      and(
        eq(userSessions.id, sessionId),
        eq(userSessions.userId, userId),
        gt(userSessions.expiresAt, new Date().toISOString()),
      ),
    )
    .limit(1);

  return secondsUntil(row?.unlockedUntil) > 0;
}

/** The reader's chosen quiet window, or the safe fallback for immediate close. */
async function diaryUnlockTtlMs(userId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ autoLockSeconds: diaryLocks.autoLockSeconds })
    .from(diaryLocks)
    .where(eq(diaryLocks.userId, userId))
    .limit(1);
  const seconds = row?.autoLockSeconds ?? DIARY_AUTO_LOCK_DEFAULT_SECONDS;
  return seconds > 0 ? seconds * 1000 : DIARY_LEAVE_FALLBACK_MS;
}

/** Keep an active reading session alive without extending a closed one. */
export async function touchDiaryUnlock(userId: string) {
  const sessionId = await getCurrentSessionId();
  if (!sessionId) return;
  const now = Date.now();
  const next = new Date(now + (await diaryUnlockTtlMs(userId))).toISOString();
  const db = await getDb();
  await db
    .update(userSessions)
    .set({ diaryUnlockedUntil: next })
    .where(
      and(
        eq(userSessions.id, sessionId),
        eq(userSessions.userId, userId),
        gt(userSessions.diaryUnlockedUntil, new Date(now).toISOString()),
      ),
    )
    .catch(() => undefined);
}

export async function markDiaryUnlocked(userId: string): Promise<boolean> {
  const sessionId = await getCurrentSessionId();
  if (!sessionId) return false;
  const db = await getDb();
  const updated = await db
    .update(userSessions)
    .set({
      diaryUnlockedUntil: new Date(
        Date.now() + (await diaryUnlockTtlMs(userId)),
      ).toISOString(),
    })
    .where(and(eq(userSessions.id, sessionId), eq(userSessions.userId, userId)))
    .returning({ id: userSessions.id });
  if (updated.length > 0) {
    const jar = await cookies();
    jar.delete(DIARY_LEAVE_COOKIE);
    // One document load is allowed to render the book as open: the redirect
    // that follows this unlock. The diary clears the marker in the browser.
    jar.set(DIARY_OPEN_COOKIE, "1", { path: "/", sameSite: "lax", maxAge: 120 });
  }
  return updated.length > 0;
}

/** Close the book everywhere; used when a PIN is set, changed or removed. */
export async function clearDiaryUnlocks(userId: string) {
  const db = await getDb();
  await db
    .update(userSessions)
    .set({ diaryUnlockedUntil: null })
    .where(eq(userSessions.userId, userId))
    .catch(() => undefined);
}

/** Close every other browser after a PIN change, keep this one reading. */
export async function clearOtherDiaryUnlocks(userId: string) {
  const sessionId = await getCurrentSessionId();
  const db = await getDb();
  const condition = sessionId
    ? and(eq(userSessions.userId, userId), ne(userSessions.id, sessionId))
    : eq(userSessions.userId, userId);
  await db
    .update(userSessions)
    .set({ diaryUnlockedUntil: null })
    .where(condition)
    .catch(() => undefined);
}

/**
 * The browser reports that this tab left the diary. Only the immediate mode
 * acts here: the timed modes keep their quiet window. A missing lock row or
 * an already-closed book is a no-op, so the endpoint is safe to retry.
 */
export async function lockDiaryOnLeave(userId: string): Promise<boolean> {
  const sessionId = await getCurrentSessionId();
  if (!sessionId) return false;

  const db = await getDb();
  const [lock] = await db
    .select({ autoLockSeconds: diaryLocks.autoLockSeconds })
    .from(diaryLocks)
    .where(eq(diaryLocks.userId, userId))
    .limit(1);
  if (!lock || lock.autoLockSeconds > 0) return false;

  const updated = await db
    .update(userSessions)
    .set({ diaryUnlockedUntil: null })
    .where(
      and(
        eq(userSessions.id, sessionId),
        eq(userSessions.userId, userId),
        isNotNull(userSessions.diaryUnlockedUntil),
      ),
    )
    .returning({ id: userSessions.id });
  return updated.length > 0;
}

/**
 * Called before a diary surface renders. In the immediate mode a refresh, a
 * typed URL or a second tab is a fresh entry, so the book is closed before any
 * content is sent — the tab cannot ask for its own re-entry. Two loads are
 * exempt: the one right after an unlock (hand-off marker) and an in-app soft
 * navigation (RSC request), which never left the diary. Timed modes ignore all
 * of this and keep their quiet window.
 */
export async function closeBookOnEntry(userId: string) {
  const jar = await cookies();
  if (jar.get(DIARY_OPEN_COOKIE)?.value === "1") return;

  const left = jar.get(DIARY_LEAVE_COOKIE)?.value === "1";
  const requestHeaders = await headers();
  const inAppRequest =
    requestHeaders.get("rsc") === "1" || requestHeaders.has("next-action");
  if (!left && inAppRequest) return;

  await lockDiaryOnLeave(userId).catch(() => undefined);
}

export type PinCheckResult =
  | { ok: true }
  | {
      ok: false;
      reason: "not-configured" | "locked" | "wrong";
      retryAfterSeconds: number;
      attemptsLeft: number;
    };

/**
 * Verify a PIN and update the shared failure counter. The counter lives in D1,
 * not a cookie, so clearing browser state cannot reset a cooldown. A correct
 * PIN also opens the current session for the reader's chosen close window.
 *
 * The attempt is claimed with one atomic UPDATE before the hash is checked.
 * Two parallel guesses therefore cannot both read the same counter and erase
 * each other's increment — a four-digit PIN deserves that much.
 */
export async function checkDiaryPin(userId: string, pin: string): Promise<PinCheckResult> {
  const db = await getDb();
  const [row] = await db
    .select({
      pinHash: diaryLocks.pinHash,
      lockedUntil: diaryLocks.lockedUntil,
    })
    .from(diaryLocks)
    .where(eq(diaryLocks.userId, userId))
    .limit(1);

  if (!row) {
    return { ok: false, reason: "not-configured", retryAfterSeconds: 0, attemptsLeft: 0 };
  }

  const wait = secondsUntil(row.lockedUntil);
  if (wait > 0) {
    return { ok: false, reason: "locked", retryAfterSeconds: wait, attemptsLeft: 0 };
  }

  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const future = (seconds: number) => new Date(now + seconds * 1000).toISOString();
  const [claimed] = await db
    .update(diaryLocks)
    .set({
      failedAttempts: sql`${diaryLocks.failedAttempts} + 1`,
      lockedUntil: sql`CASE
        WHEN ${diaryLocks.failedAttempts} + 1 >= ${DIARY_FREE_TRIES + 2} THEN ${future(600)}
        WHEN ${diaryLocks.failedAttempts} + 1 = ${DIARY_FREE_TRIES + 1} THEN ${future(120)}
        WHEN ${diaryLocks.failedAttempts} + 1 = ${DIARY_FREE_TRIES} THEN ${future(30)}
        ELSE NULL
      END`,
      updatedAt: nowIso,
    })
    .where(
      and(
        eq(diaryLocks.userId, userId),
        or(isNull(diaryLocks.lockedUntil), lte(diaryLocks.lockedUntil, nowIso)),
      ),
    )
    .returning({ failedAttempts: diaryLocks.failedAttempts, lockedUntil: diaryLocks.lockedUntil });

  if (!claimed) {
    const [locked] = await db
      .select({ lockedUntil: diaryLocks.lockedUntil })
      .from(diaryLocks)
      .where(eq(diaryLocks.userId, userId))
      .limit(1);
    return {
      ok: false,
      reason: "locked",
      retryAfterSeconds: Math.max(1, secondsUntil(locked?.lockedUntil)),
      attemptsLeft: 0,
    };
  }

  if (await verifyPassword(pin, row.pinHash)) {
    await db
      .update(diaryLocks)
      .set({ failedAttempts: 0, lockedUntil: null, updatedAt: nowIso })
      .where(eq(diaryLocks.userId, userId));
    await markDiaryUnlocked(userId);
    return { ok: true };
  }

  const cooldown = secondsUntil(claimed.lockedUntil);
  if (cooldown > 0) {
    await logDiaryLockEvent(
      userId,
      "lockout",
      `Too many wrong PINs (${claimed.failedAttempts}); ${cooldown} second cooldown.`,
    );
  }

  return {
    ok: false,
    reason: cooldown > 0 ? "locked" : "wrong",
    retryAfterSeconds: cooldown,
    attemptsLeft: Math.max(0, DIARY_FREE_TRIES - claimed.failedAttempts),
  };
}

export async function hashDiaryPin(pin: string) {
  return hashPassword(pin);
}

/* -------------------------------------------------------------------------- */
/* AI grant helpers                                                           */
/* -------------------------------------------------------------------------- */

export type ApprovedDiaryGrant = {
  id: string;
  toolName: string;
  expiresAt: string;
};

export async function findApprovedDiaryGrant(
  userId: string,
  tokenId: string,
): Promise<ApprovedDiaryGrant | null> {
  const db = await getDb();
  const [row] = await db
    .select({
      id: diaryMcpGrants.id,
      toolName: diaryMcpGrants.toolName,
      expiresAt: diaryMcpGrants.expiresAt,
    })
    .from(diaryMcpGrants)
    .where(
      and(
        eq(diaryMcpGrants.userId, userId),
        eq(diaryMcpGrants.tokenId, tokenId),
        eq(diaryMcpGrants.status, "approved"),
        gt(diaryMcpGrants.expiresAt, new Date().toISOString()),
      ),
    )
    .orderBy(desc(diaryMcpGrants.approvedAt))
    .limit(1);
  return row ?? null;
}

export async function findOrCreatePendingDiaryGrant(
  userId: string,
  tokenId: string,
  toolName: string,
): Promise<{ id: string; expiresAt: string }> {
  const db = await getDb();
  const now = Date.now();
  const [existing] = await db
    .select({ id: diaryMcpGrants.id, expiresAt: diaryMcpGrants.expiresAt })
    .from(diaryMcpGrants)
    .where(
      and(
        eq(diaryMcpGrants.userId, userId),
        eq(diaryMcpGrants.tokenId, tokenId),
        eq(diaryMcpGrants.status, "pending"),
        gt(diaryMcpGrants.expiresAt, new Date(now).toISOString()),
      ),
    )
    .orderBy(desc(diaryMcpGrants.requestedAt))
    .limit(1);
  if (existing) return existing;

  const id = crypto.randomUUID();
  const expiresAt = new Date(now + DIARY_MCP_GRANT_TTL_MS).toISOString();
  await db.insert(diaryMcpGrants).values({
    id,
    userId,
    tokenId,
    toolName,
    status: "pending",
    requestedAt: new Date(now).toISOString(),
    expiresAt,
    createdAt: new Date(now).toISOString(),
  });
  return { id, expiresAt };
}

export type PendingDiaryGrant = {
  id: string;
  toolName: string;
  requestedAt: string;
  expiresAt: string;
  clientLabel: string;
  tokenPrefix: string;
};

/** Pending requests for the approval screen, newest first. */
export async function listPendingDiaryGrants(userId: string): Promise<PendingDiaryGrant[]> {
  const db = await getDb();
  const rows = await db
    .select({
      id: diaryMcpGrants.id,
      toolName: diaryMcpGrants.toolName,
      requestedAt: diaryMcpGrants.requestedAt,
      expiresAt: diaryMcpGrants.expiresAt,
      tokenId: diaryMcpGrants.tokenId,
    })
    .from(diaryMcpGrants)
    .where(
      and(
        eq(diaryMcpGrants.userId, userId),
        eq(diaryMcpGrants.status, "pending"),
        gt(diaryMcpGrants.expiresAt, new Date().toISOString()),
      ),
    )
    .orderBy(desc(diaryMcpGrants.requestedAt))
    .limit(10);

  if (!rows.length) return [];

  // The token row may be gone; the grant then simply cannot be approved.
  const tokenIds = [...new Set(rows.map((row) => row.tokenId))];
  const tokens = tokenIds.length
    ? await db
        .select({
          id: creatorAccessTokens.id,
          clientId: creatorAccessTokens.clientId,
          kind: creatorAccessTokens.kind,
        })
        .from(creatorAccessTokens)
        .where(inArray(creatorAccessTokens.id, tokenIds))
    : [];

  const tokenById = new Map(tokens.map((token) => [token.id, token]));
  const clientIds = [
    ...new Set(tokens.map((token) => token.clientId).filter((id): id is string => Boolean(id))),
  ];
  const clients = clientIds.length
    ? await db
        .select({ id: creatorOauthClients.id, name: creatorOauthClients.name })
        .from(creatorOauthClients)
        .where(inArray(creatorOauthClients.id, clientIds))
    : [];
  const clientById = new Map(clients.map((client) => [client.id, client.name]));

  return rows.map((row) => {
    const token = tokenById.get(row.tokenId);
    const clientName = token?.clientId ? clientById.get(token.clientId) : null;
    return {
      id: row.id,
      toolName: row.toolName,
      requestedAt: row.requestedAt,
      expiresAt: row.expiresAt,
      clientLabel: clientName ?? (token?.kind === "pat" ? "Personal MCP token" : "Creator MCP client"),
      tokenPrefix: row.tokenId.slice(0, 8),
    };
  });
}

export async function approveDiaryGrant(userId: string, grantId: string) {
  const db = await getDb();
  const now = new Date();
  const updated = await db
    .update(diaryMcpGrants)
    .set({
      status: "approved",
      approvedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + DIARY_MCP_GRANT_TTL_MS).toISOString(),
    })
    .where(
      and(
        eq(diaryMcpGrants.id, grantId),
        eq(diaryMcpGrants.userId, userId),
        eq(diaryMcpGrants.status, "pending"),
        gt(diaryMcpGrants.expiresAt, now.toISOString()),
      ),
    )
    .returning({ id: diaryMcpGrants.id });
  return updated.length > 0;
}

export async function denyDiaryGrant(userId: string, grantId: string) {
  const db = await getDb();
  const updated = await db
    .update(diaryMcpGrants)
    .set({ status: "denied" })
    .where(
      and(
        eq(diaryMcpGrants.id, grantId),
        eq(diaryMcpGrants.userId, userId),
        eq(diaryMcpGrants.status, "pending"),
      ),
    )
    .returning({ id: diaryMcpGrants.id });
  return updated.length > 0;
}

export async function revokeDiaryGrants(userId: string) {
  const db = await getDb();
  await db
    .update(diaryMcpGrants)
    .set({ status: "revoked" })
    .where(
      and(
        eq(diaryMcpGrants.userId, userId),
        eq(diaryMcpGrants.status, "approved"),
      ),
    )
    .catch(() => undefined);
}

export type ActiveDiaryGrant = {
  id: string;
  toolName: string;
  approvedAt: string | null;
  expiresAt: string;
};

/** Approved grants currently usable by an AI client. */
export async function listActiveDiaryGrants(userId: string): Promise<ActiveDiaryGrant[]> {
  const db = await getDb();
  return db
    .select({
      id: diaryMcpGrants.id,
      toolName: diaryMcpGrants.toolName,
      approvedAt: diaryMcpGrants.approvedAt,
      expiresAt: diaryMcpGrants.expiresAt,
    })
    .from(diaryMcpGrants)
    .where(
      and(
        eq(diaryMcpGrants.userId, userId),
        eq(diaryMcpGrants.status, "approved"),
        gt(diaryMcpGrants.expiresAt, new Date().toISOString()),
      ),
    )
    .orderBy(desc(diaryMcpGrants.expiresAt))
    .limit(10);
}

/** Clear expired rows opportunistically; one indexed delete, no cron. */
export async function pruneDiaryLockState(userId: string) {
  const db = await getDb();
  const now = new Date().toISOString();
  await Promise.all([
    db
      .delete(diaryMcpGrants)
      .where(
        and(
          eq(diaryMcpGrants.userId, userId),
          lt(diaryMcpGrants.expiresAt, now),
          ne(diaryMcpGrants.status, "approved"),
        ),
      )
      .catch(() => undefined),
    db
      .delete(diaryLockEvents)
      .where(
        and(
          eq(diaryLockEvents.userId, userId),
          lt(diaryLockEvents.createdAt, new Date(Date.now() - 90 * 86_400_000).toISOString()),
        ),
      )
      .catch(() => undefined),
  ]);
}
