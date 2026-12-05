import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDownloadArgs,
  classifyYtDlpFailure,
  errorPayload,
  isYouTubeId,
  parseConfig,
  pickLargestMp4,
  signDownloadId,
  verifySignature,
} from "./lib.mjs";

test("config: safe defaults", () => {
  const config = parseConfig({});
  assert.equal(config.maxHeight, 480);
  assert.equal(config.maxConcurrent, 2);
  assert.equal(config.timeoutMs, 20 * 60_000);
  assert.equal(config.maxFilesize, "1200M");
  assert.equal(config.secret, "");
  assert.equal(config.cookiesB64, "");
  assert.equal(config.proxy, "");
  assert.equal(config.playerClient, "");
});

test("config: clamps hostile values", () => {
  const config = parseConfig({
    PORT: "99999",
    MAX_CONCURRENT: "0",
    MAX_HEIGHT: "4320",
    DOWNLOAD_TIMEOUT_MS: "1",
    MAX_FILESIZE: "  ",
  });
  assert.equal(config.port, 65535);
  assert.equal(config.maxConcurrent, 1);
  assert.equal(config.maxHeight, 1080);
  assert.equal(config.timeoutMs, 60_000);
  assert.equal(config.maxFilesize, "1200M");
});

test("config: player client cannot inject extra arguments", () => {
  assert.equal(
    parseConfig({ YTDLP_PLAYER_CLIENT: "mweb,tv" }).playerClient,
    "mweb,tv",
  );
  const hostile = parseConfig({
    YTDLP_PLAYER_CLIENT: "mweb; rm -rf / --exec whoami",
  }).playerClient;
  assert.equal(/[^A-Za-z0-9_,-]/.test(hostile), false);
});

test("youtube ids: exact 11 chars", () => {
  assert.equal(isYouTubeId("y5bDGjfSMbI"), true);
  assert.equal(isYouTubeId("jNQXAC9IVRw"), true);
  assert.equal(isYouTubeId("short"), false);
  assert.equal(isYouTubeId("../../etc/passwd"), false);
  assert.equal(isYouTubeId("y5bDGjfSMbI&x=1"), false);
});

test("signature: round trip", () => {
  const secret = "test-secret";
  const id = "y5bDGjfSMbI";
  const exp = Math.floor(Date.now() / 1000) + 600;
  const sig = signDownloadId(secret, id, exp);
  assert.deepEqual(
    verifySignature({ secret, id, exp, sig }),
    { ok: true },
  );
});

test("signature: expired, wrong and too-far-future are rejected", () => {
  const secret = "test-secret";
  const id = "y5bDGjfSMbI";
  const now = Date.now();

  const expiredExp = Math.floor(now / 1000) - 120;
  assert.equal(
    verifySignature({
      secret,
      id,
      exp: expiredExp,
      sig: signDownloadId(secret, id, expiredExp),
      now,
    }).ok,
    false,
  );

  const futureExp = Math.floor(now / 1000) + 600;
  assert.equal(
    verifySignature({
      secret,
      id,
      exp: futureExp,
      sig: signDownloadId(secret, id, futureExp),
      now,
    }).ok,
    true,
  );
  assert.equal(
    verifySignature({ secret, id, exp: futureExp, sig: "0".repeat(64), now }).ok,
    false,
  );

  const tooFar = Math.floor(now / 1000) + 60 * 60;
  assert.equal(
    verifySignature({
      secret,
      id,
      exp: tooFar,
      sig: signDownloadId(secret, id, tooFar),
      now,
    }).ok,
    false,
  );
});

test("signature: disabled without a secret", () => {
  assert.deepEqual(
    verifySignature({ secret: "", id: "y5bDGjfSMbI", exp: 0, sig: "" }),
    { ok: true },
  );
});

test("args: 480p, mp4 merge, size cap, one URL", () => {
  const config = parseConfig({});
  const args = buildDownloadArgs(config, "y5bDGjfSMbI", "/tmp/dl");
  assert.ok(args.includes("--merge-output-format"));
  assert.ok(args.includes("mp4"));
  assert.ok(args.includes("--max-filesize"));
  assert.ok(args.includes("1200M"));
  assert.ok(args.some((arg) => arg.includes("height<=480")));
  assert.equal(args.at(-1), "https://www.youtube.com/watch?v=y5bDGjfSMbI");
  assert.equal(args.filter((arg) => arg.startsWith("https://")).length, 1);
  assert.equal(args.includes("--cookies"), false);
  assert.equal(args.includes("--proxy"), false);
  assert.equal(args.includes("--extractor-args"), false);
});

test("args: optional cookies, proxy and player client", () => {
  const config = parseConfig({
    YTDLP_PROXY: "http://127.0.0.1:8080",
    YTDLP_PLAYER_CLIENT: "mweb,tv",
  });
  config.cookiesPath = "/tmp/cookies.txt";
  const args = buildDownloadArgs(config, "y5bDGjfSMbI", "/tmp/dl");

  for (const [flag, value] of [
    ["--cookies", "/tmp/cookies.txt"],
    ["--proxy", "http://127.0.0.1:8080"],
    ["--extractor-args", "youtube:player_client=mweb,tv"],
  ]) {
    const at = args.indexOf(flag);
    assert.notEqual(at, -1, `${flag} is present`);
    assert.equal(args[at + 1], value);
  }
  assert.equal(args.at(-1), "https://www.youtube.com/watch?v=y5bDGjfSMbI");
});

test("errors: bot, unavailable, rate limit, timeout, disk", () => {
  assert.equal(
    classifyYtDlpFailure("Sign in to confirm you're not a bot").code,
    "upstream_blocked",
  );
  assert.equal(
    classifyYtDlpFailure("ERROR: [youtube] x: Video unavailable").code,
    "video_unavailable",
  );
  assert.equal(
    classifyYtDlpFailure("HTTP Error 429: Too Many Requests").code,
    "upstream_busy",
  );
  assert.equal(classifyYtDlpFailure("socket timed out").code, "timeout");
  assert.equal(
    classifyYtDlpFailure("No space left on device").code,
    "storage_full",
  );
  assert.equal(
    classifyYtDlpFailure("File is larger than max-filesize").code,
    "file_too_large",
  );
  assert.equal(classifyYtDlpFailure("something else").code, "upstream_failed");
});

test("files: largest mp4 wins, other extensions ignored", () => {
  const picked = pickLargestMp4([
    { name: "video.mp4", size: 10 },
    { name: "video.webm", size: 999 },
    { name: "merged.mp4", size: 42 },
  ]);
  assert.equal(picked.name, "merged.mp4");
  assert.equal(pickLargestMp4([]), null);
});

test("error payload: retryable only where safe", () => {
  const busy = errorPayload("busy");
  assert.equal(busy.error.code, "busy");
  assert.equal(busy.error.retryable, true);

  const invalid = errorPayload("invalid_id");
  assert.equal(invalid.error.retryable, false);
  assert.ok(invalid.error.message.length > 0);
});
