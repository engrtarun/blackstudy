import { describe, expect, test } from "bun:test";
import {
  VIDEO_ASSET_PREFIX,
  buildVideoAssetName,
  formatVideoBytes,
  isVideoAssetPath,
  isVideoFileName,
  videoAssetPath,
  videoMimeFor,
} from "../../src/lib/video-assets";

describe("isVideoFileName", () => {
  test("accepts safe mp4, webm and mov names", () => {
    expect(isVideoFileName("cc-python-trailer-abc123.mp4")).toBe(true);
    expect(isVideoFileName("trailer.webm")).toBe(true);
    expect(isVideoFileName("a.b-c_d.mov")).toBe(true);
  });

  test("rejects paths, traversal and other extensions", () => {
    expect(isVideoFileName("../secret.mp4")).toBe(false);
    expect(isVideoFileName("nested/file.mp4")).toBe(false);
    expect(isVideoFileName("file..mp4")).toBe(false);
    expect(isVideoFileName("trailer.mkv")).toBe(false);
    expect(isVideoFileName(".mp4")).toBe(false);
    expect(isVideoFileName(undefined)).toBe(false);
    expect(isVideoFileName(42)).toBe(false);
  });
});

describe("buildVideoAssetName", () => {
  test("slugs the display name and stamps it for immutability", () => {
    const name = buildVideoAssetName("Class 12 — Physics Trailer.MP4", 1_700_000_000_000);
    expect(name).toBe(`class-12-physics-trailer-${(1_700_000_000_000).toString(36)}.mp4`);
    expect(isVideoFileName(name!)).toBe(true);
  });

  test("falls back to a 'video' slug and rejects unknown extensions", () => {
    const name = buildVideoAssetName("!!!.webm", 7);
    expect(name).toBe(`video-${(7).toString(36)}.webm`);
    expect(buildVideoAssetName("trailer.mkv", 7)).toBeNull();
    expect(buildVideoAssetName("no-extension", 7)).toBeNull();
  });

  test("truncates a long slug without breaking the name limit", () => {
    const name = buildVideoAssetName(`${"a".repeat(200)}.mp4`, 42)!;
    expect(name.length).toBeLessThanOrEqual(120);
    expect(isVideoFileName(name)).toBe(true);
  });
});

describe("asset paths", () => {
  test("round-trips through the proxy prefix", () => {
    const path = videoAssetPath("my trailer.mp4");
    expect(path).toBe(`${VIDEO_ASSET_PREFIX}my%20trailer.mp4`);
    expect(isVideoAssetPath(path)).toBe(true);
  });

  test("only the proxy prefix counts as a cacheable asset", () => {
    expect(isVideoAssetPath("/videos/hero/cc-python-trailer.mp4")).toBe(false);
    expect(isVideoAssetPath("https://example.com/asset.mp4")).toBe(false);
    expect(isVideoAssetPath(undefined)).toBe(false);
  });
});

describe("mime and size helpers", () => {
  test("maps known extensions and defaults to binary", () => {
    expect(videoMimeFor("trailer.mp4")).toBe("video/mp4");
    expect(videoMimeFor("trailer.webm")).toBe("video/webm");
    expect(videoMimeFor("trailer.mov")).toBe("video/quicktime");
    expect(videoMimeFor("trailer.avi")).toBe("application/octet-stream");
  });

  test("formats bytes for the admin list", () => {
    expect(formatVideoBytes(0)).toBe("0 MB");
    expect(formatVideoBytes(512 * 1024)).toBe("512 KB");
    expect(formatVideoBytes(6.9 * 1024 * 1024)).toBe("6.9 MB");
  });
});
