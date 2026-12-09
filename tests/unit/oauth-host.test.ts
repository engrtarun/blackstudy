import { describe, expect, test } from "bun:test";
import {
  isCanonicalOAuthHost,
  requestPublicHost,
} from "../../src/lib/oauth-host";

function requestWith(headers: Record<string, string> = {}) {
  return { headers: new Headers(headers) };
}

describe("requestPublicHost", () => {
  test("prefers the Pages proxy's private public-host header", () => {
    expect(
      requestPublicHost(
        requestWith({
          host: "blackstudy.poco-tarundilwal.workers.dev",
          "x-blackstudy-public-host": "blackstudy.pages.dev",
        }),
      ),
    ).toBe("blackstudy.pages.dev");
  });

  test("prefers the private header over x-forwarded-host", () => {
    expect(
      requestPublicHost(
        requestWith({
          "x-blackstudy-public-host": "blackstudy.pages.dev",
          "x-forwarded-host": "blackstudy.poco-tarundilwal.workers.dev",
        }),
      ),
    ).toBe("blackstudy.pages.dev");
  });

  test("prefers the Pages proxy's forwarded host", () => {
    expect(
      requestPublicHost(
        requestWith({
          host: "blackstudy.poco-tarundilwal.workers.dev",
          "x-forwarded-host": "blackstudy.pages.dev",
        }),
      ),
    ).toBe("blackstudy.pages.dev");
  });

  test("falls back to host when the proxy header is absent", () => {
    expect(
      requestPublicHost(requestWith({ host: "blackstudy.pages.dev" })),
    ).toBe("blackstudy.pages.dev");
  });

  test("uses the first entry of a comma-separated forwarded chain", () => {
    expect(
      requestPublicHost(
        requestWith({ "x-forwarded-host": "blackstudy.pages.dev, proxy.internal" }),
      ),
    ).toBe("blackstudy.pages.dev");
  });

  test("returns an empty string for missing headers", () => {
    expect(requestPublicHost(requestWith())).toBe("");
  });
});

describe("isCanonicalOAuthHost", () => {
  test("accepts the configured canonical host", () => {
    expect(
      isCanonicalOAuthHost("blackstudy.pages.dev", "https://blackstudy.pages.dev"),
    ).toBe(true);
  });

  test("rejects preview deployments and other hosts", () => {
    expect(
      isCanonicalOAuthHost("preview.blackstudy.pages.dev", "https://blackstudy.pages.dev"),
    ).toBe(false);
    expect(
      isCanonicalOAuthHost("blackstudy.poco-tarundilwal.workers.dev", "https://blackstudy.pages.dev"),
    ).toBe(false);
  });

  test("accepts localhost for development", () => {
    expect(isCanonicalOAuthHost("localhost:3000")).toBe(true);
    expect(isCanonicalOAuthHost("127.0.0.1:8787")).toBe(true);
  });

  test("fails closed when the host or configured URL is malformed", () => {
    expect(isCanonicalOAuthHost("", "https://blackstudy.pages.dev")).toBe(false);
    expect(isCanonicalOAuthHost("blackstudy.pages.dev", "not a url")).toBe(false);
  });

  test("allows any host when no canonical URL is configured", () => {
    expect(isCanonicalOAuthHost("example.com")).toBe(true);
  });
});
