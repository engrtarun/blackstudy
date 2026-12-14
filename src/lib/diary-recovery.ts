import "server-only";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { diaryLockRecoveries } from "@/db/schema";
import { safeEqual, sha256Hex } from "@/lib/security";

const RECOVERY_COOKIE = "bs_diary_recovery";

function hexToBytes(value: string) {
  if (value.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(value)) return null;
  const bytes = new Uint8Array(value.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

/**
 * Read the short-lived grant created after the emailed code is verified.
 * The cookie holds `<challengeId>.<token>`; D1 holds only sha256(token).
 */
export async function getDiaryRecoveryGrant(userId: string) {
  const store = await cookies();
  const raw = store.get(RECOVERY_COOKIE)?.value;
  if (!raw) return null;
  const dot = raw.indexOf(".");
  if (dot <= 0) return null;
  const challengeId = raw.slice(0, dot);
  const token = raw.slice(dot + 1);
  if (!/^[0-9a-f-]{36}$/i.test(challengeId) || token.length < 32) return null;

  const db = await getDb();
  const [row] = await db
    .select({
      id: diaryLockRecoveries.id,
      tokenHash: diaryLockRecoveries.tokenHash,
      expiresAt: diaryLockRecoveries.expiresAt,
    })
    .from(diaryLockRecoveries)
    .where(
      and(
        eq(diaryLockRecoveries.id, challengeId),
        eq(diaryLockRecoveries.userId, userId),
        gt(diaryLockRecoveries.expiresAt, new Date().toISOString()),
      ),
    )
    .limit(1);
  if (!row?.tokenHash) return null;

  const expected = hexToBytes(row.tokenHash);
  const candidate = hexToBytes(await sha256Hex(token));
  if (!expected || !candidate || !safeEqual(candidate, expected)) return null;
  return { challengeId: row.id, expiresAt: row.expiresAt };
}
