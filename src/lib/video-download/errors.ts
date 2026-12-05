/**
 * Stable error contract for every download path (local yt-dlp and the
 * standalone downloader service). Keep this table in sync with
 * `services/video-downloader/lib.mjs` and `docs/downloads/README.md`.
 */
export const DOWNLOAD_ERROR_STATUS = {
  invalid_id: 400,
  unauthorized: 403,
  not_configured: 501,
  service_unreachable: 503,
  service_busy: 429,
  service_rejected: 502,
  video_unavailable: 404,
  upstream_blocked: 502,
  upstream_busy: 503,
  format_unavailable: 422,
  file_too_large: 413,
  storage_full: 507,
  timeout: 504,
  client_aborted: 499,
  no_file: 502,
  upstream_failed: 502,
  internal: 500,
} as const;

export type DownloadErrorCode = keyof typeof DOWNLOAD_ERROR_STATUS;

const RETRYABLE: Partial<Record<DownloadErrorCode, boolean>> = {
  service_unreachable: true,
  service_busy: true,
  upstream_blocked: true,
  upstream_busy: true,
  upstream_failed: true,
  timeout: true,
};

export type DownloadErrorBody = {
  error: {
    code: DownloadErrorCode;
    message: string;
    retryable: boolean;
    requestId: string;
  };
};

export class DownloadError extends Error {
  readonly code: DownloadErrorCode;
  readonly status: number;
  readonly retryable: boolean;
  readonly detail?: string;

  constructor(
    code: DownloadErrorCode,
    message: string,
    options?: { cause?: unknown; detail?: string },
  ) {
    super(message);
    this.name = "DownloadError";
    this.code = code;
    this.status = DOWNLOAD_ERROR_STATUS[code];
    this.retryable = RETRYABLE[code] ?? false;
    this.detail = options?.detail;
    if (options?.cause !== undefined) {
      (this as { cause?: unknown }).cause = options.cause;
    }
  }

  toBody(requestId: string): DownloadErrorBody {
    return {
      error: {
        code: this.code,
        message: this.message,
        retryable: this.retryable,
        requestId,
      },
    };
  }
}

/** Never leak a raw exception (paths, stderr, stack) to the browser. */
export function toDownloadError(error: unknown): DownloadError {
  if (error instanceof DownloadError) return error;
  if (error instanceof Error) {
    if (error.name === "AbortError") {
      return new DownloadError("client_aborted", "The download was cancelled.");
    }
    if (error.name === "TimeoutError") {
      return new DownloadError(
        "timeout",
        "The download took too long. Try a shorter video or a lower quality.",
        { cause: error },
      );
    }
  }
  return new DownloadError("internal", "The download failed unexpectedly.", {
    cause: error,
  });
}
