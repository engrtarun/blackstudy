import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { storeArticleMedia } from "@/lib/media-storage";
import { getClientIp, rateLimit } from "@/lib/security";

export const dynamic = "force-dynamic";

function sameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host && (parsed.protocol === "https:" || parsed.protocol === "http:");
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to upload images or GIFs." }, { status: 401 });
  }

  const ip = await getClientIp();
  const limit = await rateLimit("media-upload", `${user.id}:${ip}`, 25, 3600);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Upload limit reached. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.` },
      { status: 429 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose an image or GIF file first." }, { status: 400 });
  }

  if (file.size <= 0) {
    return NextResponse.json({ error: "The selected file is empty." }, { status: 400 });
  }

  // Hard ceiling before loading bytes into memory.
  if (file.size > 6 * 1024 * 1024) {
    return NextResponse.json({ error: "File is too large." }, { status: 413 });
  }

  const rawPurpose = formData.get("purpose");
  const purpose =
    rawPurpose === "avatar" || rawPurpose === "cover" ? rawPurpose : "article";

  const bytes = new Uint8Array(await file.arrayBuffer());

  try {
    const stored = await storeArticleMedia({
      uploaderId: user.id,
      filename: file.name || "image",
      bytes,
      purpose,
    });
    return NextResponse.json(stored, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
