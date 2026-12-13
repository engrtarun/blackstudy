import { NextResponse } from "next/server";
import { uploadVideoAsset } from "@/lib/github-videos";
import { getAdminSession, requestIsSameOrigin } from "@/lib/security";
import { VIDEO_ERROR_MESSAGES, videoErrorStatus } from "@/lib/video-errors";
import { VIDEO_MAX_BYTES } from "@/lib/video-assets";

export const dynamic = "force-dynamic";

/**
 * Admin upload for feed videos. Lives under /admin/ so the admin session
 * cookie (scoped to /admin) reaches it. A route handler, not a Server Action,
 * so the multipart body bypasses the 1 MB Server Action limit.
 */
export async function POST(request: Request) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Sign in as an admin first." }, { status: 401 });
  }
  if (!requestIsSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  // Reject oversized bodies before buffering the multipart payload. The extra
  // megabyte covers the form boundary and headers around the file.
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > VIDEO_MAX_BYTES + 1024 * 1024) {
    return NextResponse.json({ error: VIDEO_ERROR_MESSAGES.size }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size <= 0) {
    return NextResponse.json({ error: "Choose a video file first." }, { status: 400 });
  }
  if (file.size > VIDEO_MAX_BYTES) {
    return NextResponse.json({ error: VIDEO_ERROR_MESSAGES.size }, { status: 413 });
  }

  const result = await uploadVideoAsset(file);
  if (!result.ok) {
    return NextResponse.json(
      { error: VIDEO_ERROR_MESSAGES[result.error], code: result.error },
      { status: videoErrorStatus(result.error) },
    );
  }

  return NextResponse.json({ asset: result.asset }, { status: 201 });
}
