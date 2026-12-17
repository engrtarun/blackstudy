import { afterEach, describe, expect, test } from "bun:test";
import {
  buildCredit,
  mapCommonsResults,
  mapOpenverseResults,
  normalizeSearchQuery,
  safeMediaUrl,
  searchMedia,
} from "../../src/lib/media-search";

describe("media search query and URL safety", () => {
  test("normalizes control characters and caps length", () => {
    expect(normalizeSearchQuery("  class\u0000room   photo ")).toBe("class room photo");
    expect(normalizeSearchQuery("a".repeat(90))).toHaveLength(60);
  });

  test("only allows credential-free http(s) URLs and upgrades to https", () => {
    expect(safeMediaUrl("http://live.staticflickr.com/a.jpg")).toBe(
      "https://live.staticflickr.com/a.jpg",
    );
    expect(safeMediaUrl("https://user:pass@example.com/a.jpg")).toBeNull();
    expect(safeMediaUrl("javascript:alert(1)")).toBeNull();
    expect(safeMediaUrl("data:image/png;base64,abc")).toBeNull();
    expect(safeMediaUrl(null)).toBeNull();
  });
});

describe("Openverse result mapping", () => {
  test("maps the fields the picker needs and falls back to the full URL for thumbnails", () => {
    const items = mapOpenverseResults(
      {
        results: [
          {
            id: "abc",
            title: "A classroom",
            url: "https://live.staticflickr.com/a.jpg",
            thumbnail: "https://live.staticflickr.com/a_thumb.jpg",
            creator: "Teacher",
            license: "by-sa",
            license_version: "4.0",
            license_url: "https://creativecommons.org/licenses/by-sa/4.0/",
            foreign_landing_url: "https://flickr.com/photos/x/1",
            width: 1200,
            height: 800,
          },
          {
            id: "no-thumb",
            title: "No thumb",
            url: "https://upload.wikimedia.org/b.png",
            creator: "X",
            license: "cc0",
          },
          {
            id: "bad",
            title: "Bad",
            url: "javascript:alert(1)",
          },
        ],
      },
      "photo",
    );

    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      id: "openverse:abc",
      provider: "openverse",
      kind: "photo",
      url: "https://live.staticflickr.com/a.jpg",
      thumbUrl: "https://live.staticflickr.com/a_thumb.jpg",
      creator: "Teacher",
      license: "BY-SA 4.0",
      width: 1200,
      height: 800,
    });
    expect(items[0]!.credit).toContain("Image: Teacher");
    expect(items[1]!.thumbUrl).toBe("https://upload.wikimedia.org/b.png");
  });

  test("drops duplicate URLs and caps the result count", () => {
    const results = Array.from({ length: 40 }, (_, i) => ({
      id: String(i),
      title: `Item ${i}`,
      url: i === 0 ? "https://example.com/a.jpg" : `https://example.com/${i}.jpg`,
      thumbnail: "https://example.com/thumb.jpg",
      license: "by",
    }));
    results[1]!.url = results[0]!.url;
    const items = mapOpenverseResults({ results }, "gif");
    expect(items).toHaveLength(24);
    expect(items.every((item) => item.kind === "gif")).toBe(true);
  });
});

describe("Wikimedia Commons result mapping", () => {
  test("reads extmetadata, strips HTML and the File: prefix", () => {
    const items = mapCommonsResults(
      {
        query: {
          pages: {
            "1": {
              pageid: 1,
              title: "File:Cat funny gif.gif",
              imageinfo: [
                {
                  url: "https://upload.wikimedia.org/cat.gif",
                  thumburl: "https://upload.wikimedia.org/thumb/cat.gif",
                  descriptionurl: "https://commons.wikimedia.org/wiki/File:Cat_funny_gif.gif",
                  width: 640,
                  height: 480,
                  extmetadata: {
                    Artist: { value: '<a href="/wiki/User:X">Jane Doe</a>' },
                    LicenseShortName: { value: "CC BY-SA 4.0" },
                  },
                },
              ],
            },
          },
        },
      },
      "gif",
    );

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      provider: "wikimedia",
      kind: "gif",
      title: "Cat funny gif.gif",
      creator: "Jane Doe",
      license: "CC BY-SA 4.0",
      url: "https://upload.wikimedia.org/cat.gif",
      landingUrl: "https://commons.wikimedia.org/wiki/File:Cat_funny_gif.gif",
    });
    expect(items[0]!.credit).toContain("GIF: Jane Doe");
    expect(items[0]!.credit).toContain("Wikimedia Commons");
  });

  test("keeps the 1280 px thumbnail for photo results", () => {
    const items = mapCommonsResults(
      {
        query: {
          pages: {
            "2": {
              pageid: 2,
              title: "File:Lab.jpg",
              imageinfo: [
                {
                  url: "https://upload.wikimedia.org/lab-full.jpg",
                  thumburl: "https://upload.wikimedia.org/lab-1280.jpg",
                  descriptionurl: "https://commons.wikimedia.org/wiki/File:Lab.jpg",
                },
              ],
            },
          },
        },
      },
      "photo",
    );

    expect(items[0]).toMatchObject({
      kind: "photo",
      url: "https://upload.wikimedia.org/lab-1280.jpg",
      thumbUrl: "https://upload.wikimedia.org/lab-1280.jpg",
    });
  });
});

describe("credit line", () => {
  test("joins creator, licence and provider within the caption cap", () => {
    const credit = buildCredit("openverse", "photo", "A".repeat(300), "CC0");
    expect(credit.length).toBeLessThanOrEqual(190);
    expect(credit).toContain("Openverse");
  });
});

describe("provider orchestration", () => {
  const realFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  function stubFetch(handler: (url: string) => unknown) {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      return new Response(JSON.stringify(handler(url)), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;
  }

  test("returns Openverse photos when the primary index answers", async () => {
    stubFetch((url) => {
      expect(url).toContain("api.openverse.org");
      return {
        results: [
          {
            id: "1",
            title: "A classroom",
            url: "https://example.com/a.jpg",
            thumbnail: "https://example.com/a_thumb.jpg",
            creator: "Teacher",
            license: "by",
            license_version: "4.0",
          },
        ],
      };
    });

    const result = await searchMedia("classroom", "photo", AbortSignal.timeout(5000));
    expect(result.provider).toBe("openverse");
    expect(result.items).toHaveLength(1);
    expect(result.items[0]!.url).toBe("https://example.com/a.jpg");
  });

  test("falls back to Commons when Openverse returns nothing", async () => {
    stubFetch((url) => {
      if (url.includes("api.openverse.org")) return { results: [] };
      expect(url).toContain("commons.wikimedia.org");
      return {
        query: {
          pages: {
            "7": {
              pageid: 7,
              title: "File:Cat.gif",
              imageinfo: [
                {
                  url: "https://upload.wikimedia.org/cat.gif",
                  thumburl: "https://upload.wikimedia.org/thumb/cat.png",
                  descriptionurl: "https://commons.wikimedia.org/wiki/File:Cat.gif",
                  width: 640,
                  height: 480,
                  extmetadata: {
                    Artist: { value: "Jane" },
                    LicenseShortName: { value: "CC0" },
                  },
                },
              ],
            },
          },
        },
      };
    });

    const result = await searchMedia("cat", "gif", AbortSignal.timeout(5000));
    expect(result.provider).toBe("wikimedia");
    expect(result.items[0]!.kind).toBe("gif");
    // The GIF tab must keep the animated original, not the static thumbnail.
    expect(result.items[0]!.url).toBe("https://upload.wikimedia.org/cat.gif");
  });
});

// Real providers are a manual smoke check only: GitHub runners and offline
// machines regularly get throttled or blocked, which must not fail CI.
const liveDescribe = process.env.LIVE_MEDIA_TESTS === "1" ? describe : describe.skip;

liveDescribe("live provider search (opt-in: LIVE_MEDIA_TESTS=1)", () => {
  test("returns licensed photos from Openverse or Commons", async () => {
    const result = await searchMedia("classroom", "photo", AbortSignal.timeout(15000));
    expect(result.items.length).toBeGreaterThan(0);
    expect(["openverse", "wikimedia"]).toContain(result.provider);
    expect(result.items.every((item) => item.url.startsWith("https://"))).toBe(true);
  }, 20000);

  test("returns GIF results for the GIF tab", async () => {
    const result = await searchMedia("cat", "gif", AbortSignal.timeout(15000));
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items.every((item) => item.kind === "gif")).toBe(true);
  }, 20000);
});
