import { and, eq, or } from "drizzle-orm";
import { getDb } from "@/db";
import { sharedDiaryBooks, sharedDiaryMembers } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { base64ToBytes } from "@/lib/media-storage";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Not found", {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
  const { id } = await context.params;
  const db = await getDb();

  const [book] = await db
    .select({
      ownerId: sharedDiaryBooks.ownerUserId,
      invitedId: sharedDiaryBooks.invitedUserId,
      status: sharedDiaryBooks.status,
      mime: sharedDiaryBooks.coverMimeType,
      data: sharedDiaryBooks.coverDataBase64,
    })
    .from(sharedDiaryBooks)
    .where(eq(sharedDiaryBooks.id, id))
    .limit(1);

  if (!book?.mime || !book.data) {
    return new Response("Not found", {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  let allowed = book.ownerId === user.id;
  if (!allowed && book.status !== "revoked") {
    const [member] = await db
      .select({ id: sharedDiaryMembers.id })
      .from(sharedDiaryMembers)
      .where(
        and(
          eq(sharedDiaryMembers.bookId, id),
          eq(sharedDiaryMembers.userId, user.id),
          or(
            eq(sharedDiaryMembers.status, "pending"),
            eq(sharedDiaryMembers.status, "accepted"),
          )!,
        ),
      )
      .limit(1);
    allowed = Boolean(member);
  }

  if (!allowed) {
    return new Response("Not found", {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  return new Response(base64ToBytes(book.data), {
    headers: {
      "Content-Type": book.mime,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
