import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { mediaUploads } from "@/db/schema";
import { ALLOWED_MEDIA_MIME_TYPES, SERVABLE_MEDIA_MIME_TYPES, base64ToBytes } from "@/lib/media-storage";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return new Response("Not found", { status: 404 });
  }

  const db = await getDb();
  const [row] = await db
    .select({
      mimeType: mediaUploads.mimeType,
      filename: mediaUploads.filename,
      url: mediaUploads.url,
      dataBase64: mediaUploads.dataBase64,
    })
    .from(mediaUploads)
    .where(eq(mediaUploads.id, id))
    .limit(1);

  if (!row || !SERVABLE_MEDIA_MIME_TYPES.has(row.mimeType)) {
    return new Response("Not found", { status: 404 });
  }

  if (!row.dataBase64) {
    if (row.url && row.url.startsWith("https://") && ALLOWED_MEDIA_MIME_TYPES.has(row.mimeType)) {
      return Response.redirect(row.url, 302);
    }
    return new Response("Not found", { status: 404 });
  }

  const bytes = base64ToBytes(row.dataBase64);
  const safeName = row.filename.replace(/["\\\r\n]/g, "_").slice(0, 100);
  return new Response(bytes, {
    status: 200,
    headers: {
      "Content-Type": row.mimeType,
      "Content-Length": String(bytes.byteLength),
      "Content-Disposition": `inline; filename="${safeName}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
