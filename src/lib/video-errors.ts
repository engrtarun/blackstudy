import type { VideoError } from "@/lib/github-videos";
import { VIDEO_MAX_BYTES, formatVideoBytes } from "@/lib/video-assets";

/**
 * One wording for every video failure, shared by the upload route and the
 * delete action so the admin never sees two different explanations for the
 * same GitHub error.
 */
export const VIDEO_ERROR_MESSAGES: Record<VideoError, string> = {
  config:
    "GitHub video storage is not configured. Add GITHUB_VIDEO_TOKEN to the Worker secrets.",
  auth: "GitHub rejected the video token. Check that it is valid and has Contents: write on the repo.",
  rate: "GitHub rate limit reached. Try again in a few minutes.",
  size: `Video is too large. The limit is ${formatVideoBytes(VIDEO_MAX_BYTES)} per file.`,
  type: "That file is not an MP4, WebM or MOV video.",
  upload: "GitHub could not store the video. Try again.",
  unavailable: "That video no longer exists on GitHub.",
};

export function videoErrorStatus(error: VideoError): number {
  if (error === "size") return 413;
  if (error === "type") return 415;
  if (error === "auth" || error === "config") return 503;
  if (error === "unavailable") return 404;
  return 502;
}
