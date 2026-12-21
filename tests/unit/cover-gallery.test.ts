import { describe, expect, test } from "bun:test";
import { parseCoverGalleryJson } from "../../src/lib/cover-gallery";
import { isSafeMediaOrHttpUrl } from "../../src/lib/validation/articles";

const OG_COVER =
  "/api/og?title=10%E2%80%91Day%20Revision%20Plan&subtitle=By%20the%20end%2C%20you%E2%80%99ll%20have&eyebrow=TANYA%20STUDIES";

describe("isSafeMediaOrHttpUrl", () => {
  test("accepts the generated /api/og cover card", () => {
    expect(isSafeMediaOrHttpUrl(OG_COVER)).toBe(true);
    expect(isSafeMediaOrHttpUrl("/api/og")).toBe(true);
  });

  test("still accepts uploaded media and http(s) images", () => {
    expect(isSafeMediaOrHttpUrl("/api/media/f176f0f4-18c8-4da9-bf83-93daf74a605d")).toBe(true);
    expect(isSafeMediaOrHttpUrl("https://thumb.wikimedia.org/wikipedia/commons/thumb/a/b.jpg")).toBe(
      true,
    );
  });

  test("rejects traversal, protocol-relative and scripting URLs", () => {
    expect(isSafeMediaOrHttpUrl("/api/og/../media/x")).toBe(false);
    expect(isSafeMediaOrHttpUrl("/api/og?title=x y")).toBe(false);
    expect(isSafeMediaOrHttpUrl("/api/og?title=x\ny")).toBe(false);
    expect(isSafeMediaOrHttpUrl("//evil.example/api/og?title=x")).toBe(false);
    expect(isSafeMediaOrHttpUrl("javascript:alert(1)")).toBe(false);
  });
});

describe("parseCoverGalleryJson", () => {
  test("keeps a fallback /api/og cover visible", () => {
    const covers = parseCoverGalleryJson(null, OG_COVER, null);
    expect(covers).toHaveLength(1);
    expect(covers[0]?.url).toBe(OG_COVER);
  });
});
