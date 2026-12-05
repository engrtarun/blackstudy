#!/usr/bin/env node
/**
 * BlackStudy video downloader — HTTP layer.
 *
 * Why this exists: Cloudflare Workers cannot spawn yt-dlp/ffmpeg. Deploy this
 * as a Container (or any Node host) and point the site at it with
 * VIDEO_DOWNLOAD_URL. The site never exposes this service without a signed
 * URL when DOWNLOAD_SIGNING_SECRET is set.
 *
 * Routes:
 *   GET|HEAD /health                  liveness + yt-dlp version
 *   GET      /download/:id?exp=&sig=  MP4 attachment
 *
 * All policy and parsing lives in lib.mjs so it can be unit tested.
 */
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { createReadStream } from "node:fs";
import { mkdtemp, readdir, rm, stat, unlink, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ERROR_STATUS,
  buildDownloadArgs,
  classifyYtDlpFailure,
  errorPayload,
  httpStatus,
  isYouTubeId,
  parseConfig,
  pickLargestMp4,
  verifySignature,
} from "./lib.mjs";

const config = parseConfig();
const activeChildren = new Set();
let active = 0;
let ytDlpVersion = null;
let cookiesOwned = false;

function log(event, fields = {}) {
  console.log(JSON.stringify({ time: new Date().toISOString(), event, ...fields }));
}

function sendJson(req, res, status, payload, requestId) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Request-Id": requestId,
    ...(status === 429 ? { "Retry-After": "30" } : {}),
  });
  res.end(req.method === "HEAD" ? undefined : body);
}

function sendError(req, res, requestId, code, message) {
  const payload = errorPayload(code, message);
  payload.error.requestId = requestId;
  sendJson(req, res, httpStatus(code), payload, requestId);
}

function readYtDlpVersion() {
  return new Promise((resolve) => {
    const child = spawn(config.binary, ["--version"], {
      windowsHide: true,
      stdio: ["ignore", "pipe", "ignore"],
    });
    let stdout = "";
    const timer = setTimeout(() => {
      child.kill();
      resolve(null);
    }, 5000);
    child.stdout.on("data", (chunk) => {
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
}

/**
 * Cookies are optional; they only help hosts whose IP is asked to sign in.
 * `YTDLP_COOKIES_B64` wins and is written to a private temp file. A plain
 * `YTDLP_COOKIES_FILE` is used in place because yt-dlp writes refreshed
 * cookies back to it. Never log the contents.
 */
async function prepareCookies() {
  if (config.cookiesFile) {
    config.cookiesPath = config.cookiesFile;
    try {
      const info = await stat(config.cookiesFile);
      log("startup.cookies", { source: "file", bytes: info.size });
    } catch {
      config.cookiesPath = "";
      log("startup.warning", {
        message: "YTDLP_COOKIES_FILE does not exist; continuing without cookies",
      });
    }
    return;
  }
  if (!config.cookiesB64) return;

  const raw = Buffer.from(config.cookiesB64, "base64").toString("utf8");
  if (!raw.trim()) {
    log("startup.warning", {
      message: "YTDLP_COOKIES_B64 decoded to an empty file",
    });
    return;
  }
  if (
    !raw.startsWith("# Netscape HTTP Cookie File") &&
    !raw.startsWith("# HTTP Cookie File")
  ) {
    log("startup.warning", {
      message:
        "cookies do not start with a Netscape header; yt-dlp may reject them",
    });
  }

  const path = join(tmpdir(), `blackstudy-cookies-${process.pid}.txt`);
  await writeFile(path, raw, { mode: 0o600 });
  config.cookiesPath = path;
  cookiesOwned = true;
  log("startup.cookies", { source: "base64", bytes: raw.length });
}

function failure(code, detail) {
  const error = new Error(detail || code);
  error.code = code;
  error.detail = detail;
  return error;
}

/**
 * Windows can keep a handle on the last fragment for a moment after yt-dlp
 * dies. Retry before giving up so an aborted download does not leave a
 * multi-hundred-MB folder behind.
 */
async function removeDir(dir) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      await rm(dir, { recursive: true, force: true });
      return true;
    } catch {
      if (attempt === 3) return false;
      await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }
  }
  return false;
}

/** Remove leftovers from a crashed run. Only dirs older than six hours. */
async function removeStaleDirs() {
  const base = tmpdir();
  const cutoff = Date.now() - 6 * 60 * 60_000;
  let names;
  try {
    names = await readdir(base);
  } catch {
    return;
  }

  for (const name of names) {
    const path = join(base, name);
    try {
      if (name.startsWith("blackstudy-cookies-") && name.endsWith(".txt")) {
        const info = await stat(path);
        if (info.mtimeMs < cutoff) {
          await unlink(path);
          log("startup.cleanup", { file: name });
        }
        continue;
      }
      if (!name.startsWith("blackstudy-dl-")) continue;
      const info = await stat(path);
      if (info.isDirectory() && info.mtimeMs < cutoff && (await removeDir(path))) {
        log("startup.cleanup", { dir: name });
      }
    } catch {
      // Another instance may own it; never fail startup over cleanup.
    }
  }
}

/** Runs yt-dlp to completion; rejects with a stable `.code`. */
function download(id, dir, res) {
  return new Promise((resolve, reject) => {
    const child = spawn(config.binary, buildDownloadArgs(config, id, dir), {
      windowsHide: true,
      stdio: ["ignore", "ignore", "pipe"],
    });
    activeChildren.add(child);

    let stderr = "";
    let settled = false;
    let killError = null;
    let timer;

    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      activeChildren.delete(child);
      res.off("close", onClose);
      if (error) reject(error);
      else resolve();
    };

    // Wait for `close` after kill so the temp files are unlocked. The forced
    // timer is a backstop for a child that ignores the signal.
    const killAndFinish = (error) => {
      if (settled || killError) return;
      killError = error;
      child.kill();
      const forced = setTimeout(() => finish(error), 2_000);
      child.once("close", () => {
        clearTimeout(forced);
        finish(error);
      });
    };

    const onClose = () => {
      if (!res.writableEnded) {
        killAndFinish(failure("client_aborted", "client disconnected"));
      }
    };

    timer = setTimeout(() => {
      killAndFinish(failure("timeout", `yt-dlp exceeded ${config.timeoutMs}ms`));
    }, config.timeoutMs);

    res.on("close", onClose);

    child.stderr.on("data", (chunk) => {
      stderr = (stderr + chunk.toString()).slice(-4000);
    });
    child.on("error", (error) => {
      finish(
        error.code === "ENOENT"
          ? failure("not_configured", `yt-dlp not found: ${config.binary}`)
          : failure("internal", error.message),
      );
    });
    child.on("close", (code) => {
      if (killError) {
        finish(killError);
        return;
      }
      if (code === 0) {
        finish();
        return;
      }
      const classified = classifyYtDlpFailure(stderr);
      finish(failure(classified.code, stderr || `yt-dlp exited ${code}`));
    });
  });
}

function contentDisposition(name) {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

async function handleDownload(id, url, req, res, requestId) {
  const startedAt = Date.now();

  const signature = verifySignature({
    secret: config.secret,
    id,
    exp: url.searchParams.get("exp"),
    sig: url.searchParams.get("sig"),
  });
  if (!signature.ok) {
    log("download.rejected", { requestId, videoId: id, code: signature.code });
    return sendError(req, res, requestId, signature.code, signature.message);
  }

  if (active >= config.maxConcurrent) {
    log("download.busy", { requestId, videoId: id, active });
    return sendError(req, res, requestId, "busy");
  }

  active += 1;
  let dir = null;
  let cleaned = false;
  const cleanup = async () => {
    if (!dir || cleaned) return;
    cleaned = true;
    if (!(await removeDir(dir))) {
      log("download.cleanup_failed", {
        requestId,
        dir: dir.split(/[\\/]/).pop(),
      });
    }
  };

  log("download.start", { requestId, videoId: id });

  try {
    dir = await mkdtemp(join(tmpdir(), "blackstudy-dl-"));
    await download(id, dir, res);

    const names = (await readdir(dir)).filter((name) =>
      name.toLowerCase().endsWith(".mp4"),
    );
    const files = await Promise.all(
      names.map(async (name) => ({
        name,
        size: (await stat(join(dir, name))).size,
      })),
    );
    const file = pickLargestMp4(files.filter((entry) => entry.size > 0));
    if (!file) throw failure("no_file", "yt-dlp produced no .mp4");

    res.writeHead(200, {
      "Content-Type": "video/mp4",
      "Content-Length": String(file.size),
      "Content-Disposition": contentDisposition(file.name),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Request-Id": requestId,
    });

    const stream = createReadStream(join(dir, file.name));
    stream.on("close", () => void cleanup());
    stream.on("error", (error) => {
      log("download.stream_error", { requestId, message: error.message });
      res.destroy();
      void cleanup();
    });
    res.on("close", () => {
      stream.destroy();
      void cleanup();
    });
    stream.pipe(res);

    log("download.ready", {
      requestId,
      videoId: id,
      bytes: file.size,
      ms: Date.now() - startedAt,
    });
  } catch (error) {
    await cleanup();
    const code =
      error?.code && Object.hasOwn(ERROR_STATUS, error.code)
        ? error.code
        : "internal";
    log("download.error", {
      requestId,
      videoId: id,
      code,
      ms: Date.now() - startedAt,
      detail: typeof error?.detail === "string" ? error.detail.slice(-500) : undefined,
    });

    if (!res.headersSent && !res.destroyed) {
      sendError(req, res, requestId, code, error?.message);
    } else {
      res.destroy();
    }
  } finally {
    active -= 1;
  }
}

const server = createServer(async (req, res) => {
  const requestId = randomUUID();

  try {
    const url = new URL(
      req.url || "/",
      `http://${req.headers.host || "localhost"}`,
    );

    if (url.pathname === "/health" || url.pathname === "/healthz") {
      if (req.method !== "GET" && req.method !== "HEAD") {
        return sendError(req, res, requestId, "method_not_allowed");
      }
      return sendJson(
        req,
        res,
        ytDlpVersion ? 200 : 503,
        {
          ok: Boolean(ytDlpVersion),
          ytDlp: ytDlpVersion,
          busy: active,
          maxConcurrent: config.maxConcurrent,
          maxHeight: config.maxHeight,
          signed: Boolean(config.secret),
          cookies: Boolean(config.cookiesPath),
          proxy: Boolean(config.proxy),
          client: config.playerClient || null,
        },
        requestId,
      );
    }

    if (req.method !== "GET") {
      return sendError(req, res, requestId, "method_not_allowed");
    }

    const match = url.pathname.match(/^\/download\/([^/]+)$/);
    if (!match) {
      return sendError(req, res, requestId, "not_found");
    }
    if (!isYouTubeId(match[1])) {
      return sendError(req, res, requestId, "invalid_id");
    }

    return await handleDownload(match[1], url, req, res, requestId);
  } catch (error) {
    log("request.error", { requestId, message: error?.message });
    if (!res.headersSent && !res.destroyed) {
      sendError(req, res, requestId, "internal");
    } else {
      res.destroy();
    }
  }
});

prepareCookies()
  .catch((error) => {
    log("startup.warning", {
      message: "cookies could not be prepared; continuing without them",
      detail: error?.message,
    });
  })
  .then(() => readYtDlpVersion())
  .then(async (version) => {
    ytDlpVersion = version;
    await removeStaleDirs();
    if (!version) {
      log("startup.warning", {
        message: "yt-dlp is not runnable; /health will return 503",
        binary: config.binary,
      });
    }
    server.listen(config.port, "0.0.0.0", () => {
      log("startup", {
        port: config.port,
        ytDlp: version,
        maxHeight: config.maxHeight,
        maxConcurrent: config.maxConcurrent,
        maxFilesize: config.maxFilesize,
        signed: Boolean(config.secret),
        cookies: Boolean(config.cookiesPath),
        proxy: Boolean(config.proxy),
        client: config.playerClient || null,
      });
    });
  });

function shutdown(signal) {
  log("shutdown", { signal, active });
  for (const child of activeChildren) child.kill();
  if (cookiesOwned && config.cookiesPath) {
    unlink(config.cookiesPath).catch(() => {});
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
