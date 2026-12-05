import type { DownloadConfig } from "./config";
import { DownloadError } from "./errors";

type NodeBits = {
  spawn: typeof import("node:child_process").spawn;
  mkdtemp: typeof import("node:fs/promises").mkdtemp;
  readdir: typeof import("node:fs/promises").readdir;
  rm: typeof import("node:fs/promises").rm;
  stat: typeof import("node:fs/promises").stat;
  createReadStream: typeof import("node:fs").createReadStream;
  tmpdir: typeof import("node:os").tmpdir;
  join: typeof import("node:path").join;
  Readable: typeof import("node:stream").Readable;
};

type DownloadedFile = { path: string; name: string; size: number };

/**
 * Node builtins are imported lazily so this module can be bundled for
 * Cloudflare Workers. The remote path never touches any of these.
 */
async function nodeBits(): Promise<NodeBits> {
  const [childProcess, fsPromises, fs, os, path, stream] = await Promise.all([
    import("node:child_process"),
    import("node:fs/promises"),
    import("node:fs"),
    import("node:os"),
    import("node:path"),
    import("node:stream"),
  ]);
  return {
    spawn: childProcess.spawn,
    mkdtemp: fsPromises.mkdtemp,
    readdir: fsPromises.readdir,
    rm: fsPromises.rm,
    stat: fsPromises.stat,
    createReadStream: fs.createReadStream,
    tmpdir: os.tmpdir,
    join: path.join,
    Readable: stream.Readable,
  };
}

/** Returns the yt-dlp version, or null when the binary is missing. */
export async function localYtDlpVersion(binary: string): Promise<string | null> {
  try {
    const { spawn } = await import("node:child_process");
    return await new Promise<string | null>((resolve) => {
      const child = spawn(binary, ["--version"], {
        windowsHide: true,
        stdio: ["ignore", "pipe", "ignore"],
      });
      let stdout = "";
      const timer = setTimeout(() => {
        child.kill();
        resolve(null);
      }, 2500);
      child.stdout.on("data", (chunk: Buffer) => {
        stdout = (stdout + chunk.toString()).slice(0, 200);
      });
      child.on("error", () => {
        clearTimeout(timer);
        resolve(null);
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        resolve(code === 0 ? stdout.trim() || "unknown" : null);
      });
    });
  } catch {
    return null;
  }
}

export async function canUseLocalDownloader(
  config: DownloadConfig,
): Promise<boolean> {
  if (config.mode !== "local") return false;
  return (await localYtDlpVersion(config.binary)) !== null;
}

/** Exported for tests and for agents reading how the command is built. */
export function buildYtDlpArgs(
  config: DownloadConfig,
  youtubeId: string,
  dir: string,
): string[] {
  return [
    "--no-playlist",
    "--no-warnings",
    "--no-cache-dir",
    "--merge-output-format",
    "mp4",
    // Prefer a merged MP4. The `/b` fallback still lets a progressive stream
    // through when YouTube has no separate video+audio pair.
    "-f",
    `bv*[height<=${config.maxHeight}][ext=mp4]+ba[ext=m4a]/b[height<=${config.maxHeight}][ext=mp4]/b`,
    "--concurrent-fragments",
    "4",
    "--retries",
    "3",
    "--fragment-retries",
    "5",
    "--socket-timeout",
    "30",
    "--max-filesize",
    config.maxFilesize,
    "-o",
    dir + "/%(title).80s.%(ext)s",
    `https://www.youtube.com/watch?v=${youtubeId}`,
  ];
}

/** Turn yt-dlp's stderr into the stable error contract. */
export function classifyYtDlpFailure(stderr: string): DownloadError {
  const text = stderr.toLowerCase();

  if (
    text.includes("sign in to confirm") ||
    text.includes("not a bot") ||
    text.includes("confirm you're not a bot")
  ) {
    return new DownloadError(
      "upstream_blocked",
      "YouTube asked this server to sign in. Try again later or watch on YouTube.",
      { detail: stderr },
    );
  }
  if (
    text.includes("age-restricted") ||
    text.includes("inappropriate for some users") ||
    text.includes("members-only")
  ) {
    return new DownloadError(
      "upstream_blocked",
      "YouTube requires a sign-in for this video. Watch it on YouTube instead.",
      { detail: stderr },
    );
  }
  if (
    text.includes("video unavailable") ||
    text.includes("private video") ||
    text.includes("has been removed") ||
    text.includes("does not exist") ||
    text.includes("this video is not available")
  ) {
    return new DownloadError(
      "video_unavailable",
      "This video is private, removed or otherwise unavailable.",
      { detail: stderr },
    );
  }
  if (text.includes("requested format is not available")) {
    return new DownloadError(
      "format_unavailable",
      "YouTube did not offer a downloadable MP4 for this video.",
      { detail: stderr },
    );
  }
  if (
    text.includes("max-filesize") ||
    text.includes("larger than max-filesize")
  ) {
    return new DownloadError(
      "file_too_large",
      "This video is larger than the download limit. Watch it on YouTube instead.",
      { detail: stderr },
    );
  }
  if (text.includes("no space left on device")) {
    return new DownloadError(
      "storage_full",
      "The downloader ran out of disk space. Try again later.",
      { detail: stderr },
    );
  }
  if (text.includes("http error 429") || text.includes("too many requests")) {
    return new DownloadError(
      "upstream_busy",
      "YouTube is rate-limiting downloads right now. Try again in a few minutes.",
      { detail: stderr },
    );
  }
  if (text.includes("timed out") || text.includes("timeout")) {
    return new DownloadError(
      "timeout",
      "The video took too long to prepare. Try again or watch on YouTube.",
      { detail: stderr },
    );
  }
  return new DownloadError(
    "upstream_failed",
    "The video could not be downloaded. Try again or watch on YouTube.",
    { detail: stderr },
  );
}

function runYtDlp(
  bits: NodeBits,
  config: DownloadConfig,
  youtubeId: string,
  dir: string,
  signal: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = bits.spawn(
      config.binary,
      buildYtDlpArgs(config, youtubeId, dir),
      { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] },
    );

    let stderr = "";
    let settled = false;
    const finish = (error?: DownloadError) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      if (error) reject(error);
      else resolve();
    };

    // Windows can keep file handles for a moment after kill(). Waiting for
    // `close` means the temp directory is removable before the route cleans up.
    const killAndFinish = (error: DownloadError) => {
      if (settled) return;
      child.kill();
      const forced = setTimeout(() => finish(error), 2_000);
      child.once("close", () => {
        clearTimeout(forced);
        finish(error);
      });
    };

    const onAbort = () => {
      killAndFinish(
        new DownloadError("client_aborted", "The download was cancelled."),
      );
    };

    const timer = setTimeout(() => {
      killAndFinish(
        new DownloadError(
          "timeout",
          "The video took too long to prepare. Try again or watch on YouTube.",
        ),
      );
    }, config.timeoutMs);

    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener("abort", onAbort, { once: true });

    child.stderr.on("data", (chunk: Buffer) => {
      stderr = (stderr + chunk.toString()).slice(-4000);
    });
    child.on("error", (error) => {
      const code = (error as NodeJS.ErrnoException).code;
      finish(
        code === "ENOENT"
          ? new DownloadError(
              "not_configured",
              `yt-dlp was not found (${config.binary}).`,
              { cause: error },
            )
          : new DownloadError("internal", "Could not start yt-dlp.", {
              cause: error,
            }),
      );
    });
    child.on("close", (code) => {
      if (code === 0) finish();
      else finish(classifyYtDlpFailure(stderr || `yt-dlp exited ${code}`));
    });
  });
}

/**
 * Best-effort temp cleanup. Windows sometimes answers EBUSY right after a
 * child process dies, and a cleanup failure must never replace the real
 * download error or crash the server with an unhandled rejection.
 */
async function removeDirectory(bits: NodeBits, dir: string): Promise<void> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      await bits.rm(dir, { recursive: true, force: true });
      return;
    } catch {
      if (attempt === 3) return;
      await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }
  }
}

/** Remove temp folders left by a crashed process. Recent ones may be active. */
async function removeStaleDirectories(bits: NodeBits): Promise<void> {
  const base = bits.tmpdir();
  const cutoff = Date.now() - 6 * 60 * 60_000;
  let names: string[];

  try {
    names = await bits.readdir(base);
  } catch {
    return;
  }

  await Promise.all(
    names
      .filter((name) => name.startsWith("blackstudy-dl-"))
      .map(async (name) => {
        const path = bits.join(base, name);
        try {
          const info = await bits.stat(path);
          if (info.isDirectory() && info.mtimeMs < cutoff) {
            await bits.rm(path, { recursive: true, force: true }).catch(() => {});
          }
        } catch {
          // Another process may own it; cleanup is best effort.
        }
      }),
  );
}

async function downloadToDirectory(
  bits: NodeBits,
  config: DownloadConfig,
  youtubeId: string,
  dir: string,
  signal: AbortSignal,
): Promise<DownloadedFile> {
  await runYtDlp(bits, config, youtubeId, dir, signal);

  const names = (await bits.readdir(dir)).filter((name) =>
    name.toLowerCase().endsWith(".mp4"),
  );
  const files = await Promise.all(
    names.map(async (name) => ({
      name,
      path: bits.join(dir, name),
      size: (await bits.stat(bits.join(dir, name))).size,
    })),
  );
  const file = files
    .filter((entry) => entry.size > 0)
    .sort((a, b) => b.size - a.size)[0];
  if (!file) {
    throw new DownloadError(
      "no_file",
      "yt-dlp finished without producing a playable MP4.",
    );
  }
  return file;
}

/**
 * Local mode: download to a temp dir, then stream the MP4 back. The directory
 * is removed when the response stream closes (success or client disconnect).
 */
export async function serveLocalDownload(options: {
  config: DownloadConfig;
  youtubeId: string;
  signal: AbortSignal;
  requestId: string;
}): Promise<Response> {
  const { config, youtubeId, signal, requestId } = options;
  if (config.mode !== "local") {
    throw new DownloadError(
      "not_configured",
      "No downloader is configured on this host.",
    );
  }

  let bits: NodeBits;
  try {
    bits = await nodeBits();
  } catch (error) {
    throw new DownloadError(
      "not_configured",
      "This host cannot run yt-dlp. Configure VIDEO_DOWNLOAD_URL instead.",
      { cause: error },
    );
  }

  await removeStaleDirectories(bits);

  let dir: string;
  try {
    dir = await bits.mkdtemp(bits.join(bits.tmpdir(), "blackstudy-dl-"));
  } catch (error) {
    throw new DownloadError(
      "internal",
      "Could not create a temporary folder for the download.",
      { cause: error },
    );
  }

  try {
    const file = await downloadToDirectory(bits, config, youtubeId, dir, signal);
    const stream = bits.createReadStream(file.path);
    let removed = false;
    const cleanup = () => {
      if (removed) return;
      removed = true;
      void removeDirectory(bits, dir);
    };
    stream.on("close", cleanup);
    stream.on("error", cleanup);

    const asciiName = file.name
      .replace(/[^\x20-\x7e]/g, "_")
      .replace(/["\\]/g, "_");

    return new Response(
      bits.Readable.toWeb(stream) as unknown as ReadableStream,
      {
        headers: {
          "Content-Type": "video/mp4",
          "Content-Length": String(file.size),
          "Content-Disposition": `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
          "X-Request-Id": requestId,
        },
      },
    );
  } catch (error) {
    await removeDirectory(bits, dir);
    throw error;
  }
}
