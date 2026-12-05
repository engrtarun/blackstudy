import type { NextRequest } from "next/server";
import { getDownloadEnv } from "@/lib/download-env";
import {
  DownloadError,
  createRemoteDownloadUrl,
  readDownloadConfig,
  serveLocalDownload,
  toDownloadError,
  warmDownloader,
} from "@/lib/video-download";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 11-char YouTube id — reject anything else before it reaches yt-dlp.
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

function newRequestId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `dl_${Date.now().toString(36)}`;
  }
}

type Params = Promise<{ youtubeId: string }>;

/**
 * One endpoint, two providers:
 *   remote — 302 to the signed downloader service (Cloudflare-friendly)
 *   local  — yt-dlp on this host, streamed as an MP4 attachment
 *
 * Every failure goes through DownloadError so the JSON shape and HTTP status
 * are the same on both paths.
 */
export async function GET(request: NextRequest, ctx: { params: Params }) {
  const id = newRequestId();

  try {
    const { youtubeId } = await ctx.params;
    if (!YOUTUBE_ID.test(youtubeId)) {
      throw new DownloadError("invalid_id", "That video id is not valid.");
    }

    const config = readDownloadConfig(await getDownloadEnv());

    if (config.mode === "remote") {
      // A free host sleeps after inactivity. Warm it before redirecting so the
      // iframe does not land on the host's "spinning up" page, which would look
      // like a failed download and force a second click.
      const health = await warmDownloader(config);
      if (!health.ok) {
        throw new DownloadError(
          "service_unreachable",
          health.message || "The downloader did not wake up in time.",
        );
      }

      const url = await createRemoteDownloadUrl(config, youtubeId);
      return new Response(null, {
        status: 302,
        headers: {
          Location: url,
          "Cache-Control": "no-store",
          "X-Request-Id": id,
        },
      });
    }

    if (config.mode === "off") {
      throw new DownloadError(
        "not_configured",
        config.invalidServiceUrl
          ? "VIDEO_DOWNLOAD_URL is not a valid http(s) URL."
          : "No downloader is configured on this host.",
      );
    }

    return await serveLocalDownload({
      config,
      youtubeId,
      signal: request.signal,
      requestId: id,
    });
  } catch (error) {
    const downloadError = toDownloadError(error);
    console.error(
      `[video-download] ${id} ${downloadError.code}: ${downloadError.message}`,
      downloadError.detail ? { detail: downloadError.detail.slice(-800) } : "",
    );

    return Response.json(downloadError.toBody(id), {
      status: downloadError.status,
      headers: {
        "Cache-Control": "no-store",
        "X-Request-Id": id,
      },
    });
  }
}
