import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { pickCover, type CoverGeneration } from "@/lib/cover-picker";
import { captureServerAiEvents } from "@/lib/posthog-server";
import { postHogLog } from "@/lib/posthog-logs";

export const dynamic = "force-dynamic";

function constantTimeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function text(value: unknown, max = 200): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/**
 * Internal cover picker. Same Commons search, same Gemini vision gate and the
 * same /api/og fallback as `scripts/tanya-article.mjs`, because both import
 * `src/lib/cover-picker.ts`.
 *
 * The cover is mandatory for publishing. This endpoint returning `source: "og"`
 * still counts: it is a real image URL rendered by `/api/og`, not a blank slot.
 *
 * Protected by `CRON_SECRET`. The Gemini key never leaves the server.
 */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      { ok: false, error: "CRON_SECRET is not configured in environment." },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }

  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token || !constantTimeMatch(token, secret)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { ok: false, error: "GEMINI_API_KEY is not configured." },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Expected a JSON body." },
      { status: 400, headers: { "cache-control": "no-store" } },
    );
  }

  const payload = (body ?? {}) as Record<string, unknown>;
  const topic = text(payload.topic);
  const query = text(payload.query);
  const queryAlt = text(payload.queryAlt);

  if (!topic || (!query && !queryAlt)) {
    return NextResponse.json(
      { ok: false, error: "topic and at least one of query/queryAlt are required." },
      { status: 400, headers: { "cache-control": "no-store" } },
    );
  }

  // One request is one trace: every vision call made while picking this cover
  // shares the trace id. It is a one-shot job, so there is no session.
  const traceId = crypto.randomUUID();
  postHogLog("info", "cover pick started", {
    endpoint: "/api/internal/cover",
    trace_id: traceId,
    query_count: [query, queryAlt].filter(Boolean).length,
  });
  const generations: Array<{ event: string; properties: Record<string, unknown> }> = [];
  const recordGeneration = (generation: CoverGeneration) => {
    generations.push({
      event: "$ai_generation",
      properties: {
        $ai_trace_id: traceId,
        $ai_session_id: null,
        $ai_span_name: "score_cover_candidate",
        $ai_model: generation.model,
        $ai_provider: "gemini",
        $ai_input: generation.input,
        $ai_input_tokens: generation.inputTokens,
        $ai_output_choices: generation.output === null
          ? undefined
          : [{ role: "assistant", content: generation.output }],
        $ai_output_tokens: generation.outputTokens,
        $ai_latency: generation.latencySeconds,
        $ai_http_status: generation.httpStatus ?? undefined,
        $ai_base_url: "https://generativelanguage.googleapis.com/v1beta",
        $ai_is_error: generation.error !== null,
        $ai_error: generation.error ?? undefined,
      },
    });
  };

  try {
    const cover = await pickCover({
      queries: [query, queryAlt].filter(Boolean),
      context: {
        topic,
        promise: text(payload.promise, 300),
        audience: text(payload.audience, 300),
      },
      apiKey,
      model: "gemini-3.5-flash-lite",
      maxCandidates: 4,
      onGeneration: (_candidate, generation) => recordGeneration(generation),
    });

    postHogLog("info", "cover pick completed", {
      endpoint: "/api/internal/cover",
      trace_id: traceId,
      vision_calls: generations.length,
    });
    await captureServerAiEvents(undefined, generations);
    return NextResponse.json(
      { ok: true, cover },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    postHogLog("error", "cover pick failed", {
      endpoint: "/api/internal/cover",
      trace_id: traceId,
      vision_calls: generations.length,
      error_type: error instanceof Error ? error.name : "unknown",
    });
    await captureServerAiEvents(undefined, generations);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Cover pick failed.",
      },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  }
}
