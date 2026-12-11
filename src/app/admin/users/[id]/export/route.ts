import { getDb } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getAdminDiary } from "@/db/admin-ops-queries";
import { logAdminAction } from "@/lib/admin-audit";
import { cleanAuditReason } from "@/lib/admin-audit-format";
import { getAdminSession } from "@/lib/security";

export const dynamic = "force-dynamic";

/** Admin-only JSON export. Password hashes, Google ids and session tokens are
 *  deliberately absent: an export is for support, not for credential theft. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await getAdminSession())) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await params;
  const url = new URL(request.url);
  const scope = url.searchParams.get("scope") === "diary" ? "diary" : "profile";
  const reason = cleanAuditReason(url.searchParams.get("reason"));

  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!user) return new Response("User not found", { status: 404 });

  if (scope === "diary") {
    if (!reason) {
      return new Response("A reason of at least 3 characters is required for diary exports.", {
        status: 400,
      });
    }
    const logged = await logAdminAction({
      action: "diary.export",
      targetType: "user",
      targetId: user.id,
      targetLabel: `@${user.username}`,
      reason,
    });
    if (!logged) {
      return new Response("Audit write failed; export refused.", { status: 500 });
    }

    const diary = await getAdminDiary(user.id);
    const payload = {
      exportedAt: new Date().toISOString(),
      scope: "diary",
      reason,
      user: { id: user.id, username: user.username, name: user.name },
      bookTitle: diary.settingsTitle,
      entries: diary.entries,
      sharedBooks: diary.shared,
    };
    return new Response(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="diary-${user.username}.json"`,
        "Cache-Control": "no-store",
      },
    });
  }

  await logAdminAction({
    action: "user.export",
    targetType: "user",
    targetId: user.id,
    targetLabel: `@${user.username}`,
    reason,
  });

  const payload = {
    exportedAt: new Date().toISOString(),
    scope: "profile",
    user: {
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      phone: user.phone,
      avatarUrl: user.avatarUrl,
      bio: user.bio,
      gender: user.gender,
      pronouns: user.pronouns,
      website: user.website,
      location: user.location,
      socialLinks: user.socialLinks,
      role: user.role,
      verifiedBadge: user.verifiedBadge,
      yellowBadge: user.yellowBadge,
      followerOffset: user.followerOffset,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      hasPassword: Boolean(user.passwordHash),
      hasGoogle: Boolean(user.googleId),
    },
  };

  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="user-${user.username}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
