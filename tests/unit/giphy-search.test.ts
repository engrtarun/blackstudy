import { describe, expect, test } from "bun:test";
import { giphyConfigured, mapGiphyResults } from "../../src/lib/giphy-search";

describe("GIPHY result mapping", () => {
  test("maps the fields the picker needs with fast previews and full inserts", () => {
    const items = mapGiphyResults({
      data: [
        {
          id: "abc123",
          title: "Teacher celebrating",
          username: "studygroup",
          url: "https://giphy.com/gifs/abc123",
          alt_text: "A teacher celebrating",
          images: {
            fixed_width: { url: "https://media.giphy.com/media/abc123/200w.gif", width: "200", height: "150" },
            fixed_width_small: { url: "https://media.giphy.com/media/abc123/100w.gif", width: "100", height: "75" },
            preview_gif: { url: "https://media.giphy.com/media/abc123/preview.gif" },
            downsized_medium: { url: "https://media.giphy.com/media/abc123/480w.gif", width: "480", height: "360" },
          },
        },
        {
          id: "no-images",
          title: "Broken entry",
          images: undefined,
        },
        {
          id: "bad-url",
          title: "Unsafe",
          images: { downsized_medium: { url: "javascript:alert(1)" } },
        },
      ],
    });

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: "giphy:abc123",
      provider: "giphy",
      kind: "gif",
      alt: "A teacher celebrating",
      creator: "studygroup",
      url: "https://media.giphy.com/media/abc123/480w.gif",
      thumbUrl: "https://media.giphy.com/media/abc123/200w.gif",
      landingUrl: "https://giphy.com/gifs/abc123",
      width: 480,
      height: 360,
    });
    expect(items[0]!.credit).toContain("GIF: studygroup");
    expect(items[0]!.credit).toContain("GIPHY");
  });

  test("falls back through the smaller renditions when the medium one is missing", () => {
    const items = mapGiphyResults({
      data: [
        {
          id: "small",
          username: "",
          images: {
            fixed_width_small: { url: "https://media.giphy.com/media/small/100w.gif" },
            preview_gif: { url: "https://media.giphy.com/media/small/preview.gif" },
          },
        },
      ],
    });

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      creator: "GIPHY",
      url: "https://media.giphy.com/media/small/preview.gif",
      thumbUrl: "https://media.giphy.com/media/small/100w.gif",
    });
    expect(items[0]!.credit).toContain("GIF: GIPHY");
  });

  test("drops duplicate insert URLs and caps the result count", () => {
    const data = Array.from({ length: 40 }, (_, i) => ({
      id: String(i),
      username: "u",
      images: {
        downsized_medium: {
          url: i === 0 ? "https://media.giphy.com/x/480w.gif" : `https://media.giphy.com/${i}/480w.gif`,
          width: "480",
          height: "360",
        },
      },
    }));
    data[1]!.images.downsized_medium.url = data[0]!.images.downsized_medium.url;

    const items = mapGiphyResults({ data });
    expect(items).toHaveLength(24);
    expect(new Set(items.map((item) => item.url)).size).toBe(24);
  });

  test("returns an empty list for unexpected payloads", () => {
    expect(mapGiphyResults(null)).toEqual([]);
    expect(mapGiphyResults({ data: "nope" })).toEqual([]);
  });
});

describe("GIPHY configuration", () => {
  test("reports whether the public key is present", () => {
    // The test process has no NEXT_PUBLIC_GIPHY_API_KEY unless CI sets one;
    // the check must simply be a boolean and never throw.
    expect(typeof giphyConfigured()).toBe("boolean");
  });
});
