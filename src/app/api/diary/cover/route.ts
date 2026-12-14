import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { diaryBookSettings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isDiaryOpen } from "@/lib/diary-access";
import { base64ToBytes } from "@/lib/media-storage";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("Not found", { status: 404, headers: { "Cache-Control": "private, no-store" } });
  if (!(await isDiaryOpen(user.id))) {
    return new Response("Not found", { status: 404, headers: { "Cache-Control": "private, no-store" } });
  }
  const [book] = await (await getDb()).select({ mime: diaryBookSettings.coverMimeType, data: diaryBookSettings.coverDataBase64 })
    .from(diaryBookSettings).where(eq(diaryBookSettings.userId, user.id)).limit(1);
  if (!book?.mime || !book.data) return new Response("Not found", { status: 404, headers: { "Cache-Control": "private, no-store" } });
  return new Response(base64ToBytes(book.data), {
    headers: {
      "Content-Type": book.mime,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
