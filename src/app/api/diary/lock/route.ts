import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { lockDiaryOnLeave } from "@/lib/diary-lock";

export const dynamic = "force-dynamic";

/**
 * Best-effort "this tab left the diary" signal from the browser. It carries no
 * body, so the same endpoint serves a normal fetch and a `sendBeacon` during
 * unload. Locking is idempotent; a signed-out or timed-mode request is a no-op.
 */
export async function POST() {
  const user = await getCurrentUser();
  if (user) await lockDiaryOnLeave(user.id).catch(() => undefined);
  return new NextResponse(null, {
    status: 204,
    headers: { "cache-control": "no-store" },
  });
}
