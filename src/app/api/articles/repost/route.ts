import { NextResponse } from "next/server";
import { executeArticleRepost } from "@/lib/reposts";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: {
    articleId?: unknown;
    pathname?: unknown;
    mode?: unknown;
    quoteNote?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON payload." }, { status: 400 });
  }

  const articleId = typeof body.articleId === "string" ? body.articleId : "";
  const pathname = typeof body.pathname === "string" ? body.pathname : undefined;
  const mode =
    body.mode === "quote" || body.mode === "remove" || body.mode === "repost"
      ? body.mode
      : "repost";
  const quoteNote = typeof body.quoteNote === "string" ? body.quoteNote : undefined;

  const result = await executeArticleRepost({ articleId, pathname, mode, quoteNote });
  const status = result.ok ? 200 : result.authRequired ? 401 : 400;
  return NextResponse.json(result, { status });
}
