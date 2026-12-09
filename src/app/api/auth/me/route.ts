import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import { getCurrentUser, USER_COOKIE } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const store = await cookies();
  // Avoid hitting D1 for anonymous visitors who have no session cookie.
  if (!store.get(USER_COOKIE)?.value) {
    return NextResponse.json(
      { user: null },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const user = await getCurrentUser();
  let unreadNotifications = 0;
  if (user) {
    const db = await getDb();
    const [row] = await db
      .select({ count: sql<number>`count(*)` })
      .from(notifications)
      .where(and(eq(notifications.userId, user.id), sql`${notifications.readAt} IS NULL`))
      .catch(() => [{ count: 0 }]);
    unreadNotifications = row?.count ?? 0;
  }

  return NextResponse.json(
    {
      user: user
        ? {
            id: user.id,
            name: user.name,
            username: user.username,
            avatarUrl: user.avatarUrl,
            avatarUrlSecondary: user.verifiedBadge ? user.avatarUrlSecondary : null,
            unreadNotifications,
          }
        : null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
