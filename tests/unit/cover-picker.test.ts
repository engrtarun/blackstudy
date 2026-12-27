import { describe, expect, test } from "bun:test";
import {
  buildOgCover,
  ogCoverAccent,
  searchOpenverse,
  wikimediaThumbUrl,
} from "../../src/lib/cover-picker";
import { accentForSeed, ogAccentForUrl } from "../../src/lib/cover-accent";

describe("wikimediaThumbUrl", () => {
  test("rewrites a Commons original into a 1280px thumb and strips utm params", () => {
    const original =
      "https://upload.wikimedia.org/wikipedia/commons/2/25/Rubber_Duck_with_Emacs.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo";
    expect(wikimediaThumbUrl(original)).toBe(
      "https://upload.wikimedia.org/wikipedia/commons/thumb/2/25/Rubber_Duck_with_Emacs.jpg/1280px-Rubber_Duck_with_Emacs.jpg",
    );
  });

  test("leaves thumb URLs, SVGs and non-Wikimedia hosts alone", () => {
    const thumb =
      "https://upload.wikimedia.org/wikipedia/commons/thumb/2/25/Rubber_Duck_with_Emacs.jpg/1280px-Rubber_Duck_with_Emacs.jpg";
    expect(wikimediaThumbUrl(thumb)).toBe(thumb);
    const svg = "https://upload.wikimedia.org/wikipedia/commons/a/ab/Diagram.svg";
    expect(wikimediaThumbUrl(svg)).toBe(svg);
    const flickr = "https://live.staticflickr.com/65535/51685325449_1af724af17_b.jpg";
    expect(wikimediaThumbUrl(flickr)).toBe(flickr);
  });
});

describe("generated OG cover", () => {
  test("carries its own accent and the URL resolves to the same colour", () => {
    const cover = buildOgCover({
      topic: "Why Talking Through Bugs Uncovers Hidden Mistakes",
      promise: "Explain a bug out loud to find the mistake faster.",
      eyebrow: "ENGR TARUN",
    });
    expect(cover.source).toBe("og");
    expect(cover.url).toContain("/api/og?");
    expect(cover.url).toContain("color=");
    const accent = ogCoverAccent(cover);
    expect(accent).toBe(accentForSeed("Why Talking Through Bugs Uncovers Hidden Mistakes"));
    expect(ogAccentForUrl(cover.url)).toBe(accent);
  });

  test("two different articles never share the old fixed lime card", () => {
    const topics = [
      "Why Talking Through Bugs Uncovers Hidden Mistakes",
      "Read a Stack Trace in 60 Seconds",
      "One Page Cornell Revision Notes",
      "How TypeScript Catches Bugs Before Runtime",
    ];
    const accents = topics.map((topic) => ogCoverAccent(buildOgCover({ topic })));
    expect(new Set(accents).size).toBeGreaterThan(1);
    expect(accents.every((accent) => /^#[0-9a-f]{6}$/.test(accent ?? ""))).toBe(true);
  });
});

describe("searchOpenverse", () => {
  test("maps licence, provider, credit and thumb URL from Openverse results", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          results: [
            {
              title: "Rubber Duck with Emacs",
              url: "https://upload.wikimedia.org/wikipedia/commons/2/25/Rubber_Duck_with_Emacs.jpg?utm_source=x",
              license: "by-sa",
              license_version: "4.0",
              creator: "Jakub T. Jankiewicz",
              foreign_landing_url: "https://commons.wikimedia.org/w/index.php?curid=130064238",
              source: "wikimedia",
              width: 7000,
              height: 4663,
              filetype: "jpg",
              mature: false,
            },
            {
              title: "Unrelated alligator",
              url: "https://live.staticflickr.com/1/2_b.jpg",
              license: "by",
              license_version: "2.0",
              creator: "Someone",
              foreign_landing_url: "https://flickr.com/x",
              source: "flickr",
              width: 1024,
              height: 683,
              filetype: "jpg",
              mature: false,
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      )) as unknown as typeof fetch;
    try {
      const results = await searchOpenverse("rubber duck debugging");
      expect(results).toHaveLength(1);
      expect(results[0]?.licence).toBe("CC BY-SA 4.0");
      expect(results[0]?.provider).toBe("Wikimedia Commons");
      expect(results[0]?.url).toBe(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/2/25/Rubber_Duck_with_Emacs.jpg/1280px-Rubber_Duck_with_Emacs.jpg",
      );
      expect(results[0]?.page).toContain("commons.wikimedia.org");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("a throttled Openverse response becomes an empty list, never an exception", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ detail: "Request was throttled." }), {
        status: 429,
        headers: { "content-type": "application/json" },
      })) as unknown as typeof fetch;
    try {
      expect(await searchOpenverse("rubber duck debugging")).toEqual([]);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
