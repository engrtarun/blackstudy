import { describe, expect, test } from "bun:test";
import { sanitizeNextPath } from "../../src/lib/next-path";

const FALLBACK = "/articles";

describe("sanitizeNextPath", () => {
  test("keeps safe site-relative paths", () => {
    expect(sanitizeNextPath("/write")).toBe("/write");
    expect(sanitizeNextPath("/articles?q=physics#top")).toBe(
      "/articles?q=physics#top",
    );
  });

  test("rejects external and protocol-relative URLs", () => {
    expect(sanitizeNextPath("https://evil.example")).toBe(FALLBACK);
    expect(sanitizeNextPath("javascript:alert(1)")).toBe(FALLBACK);
    expect(sanitizeNextPath("//evil.example")).toBe(FALLBACK);
    expect(sanitizeNextPath("/\\evil.example")).toBe(FALLBACK);
  });

  test("rejects raw control characters that URL parsers strip", () => {
    expect(sanitizeNextPath("/\t/evil.example")).toBe(FALLBACK);
    expect(sanitizeNextPath("/\n/evil.example")).toBe(FALLBACK);
    expect(sanitizeNextPath("/\r/evil.example")).toBe(FALLBACK);
    expect(sanitizeNextPath("/\u0000/evil.example")).toBe(FALLBACK);
    expect(sanitizeNextPath("/\u007f/evil.example")).toBe(FALLBACK);
  });

  test("rejects percent-encoded path separators and controls", () => {
    expect(sanitizeNextPath("/%09/evil.example")).toBe(FALLBACK);
    expect(sanitizeNextPath("/%0a/evil.example")).toBe(FALLBACK);
    expect(sanitizeNextPath("/%2f%2fevil.example")).toBe(FALLBACK);
    expect(sanitizeNextPath("/%5c%5cevil.example")).toBe(FALLBACK);
  });

  test("falls back for missing or non-string values", () => {
    expect(sanitizeNextPath(undefined)).toBe(FALLBACK);
    expect(sanitizeNextPath(null)).toBe(FALLBACK);
    expect(sanitizeNextPath(42)).toBe(FALLBACK);
    expect(sanitizeNextPath("")).toBe(FALLBACK);
  });

  test("honours a custom fallback", () => {
    expect(sanitizeNextPath("//evil.example", "/write")).toBe("/write");
  });
});
