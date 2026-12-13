import { describe, expect, test } from "bun:test";
import { faqPageJsonLd, videoObjectJsonLd } from "../../src/lib/seo/json-ld";

const baseVideo = {
  name: "SQL tutorial: full database course",
  description: "A complete SQL course.",
  thumbnailUrl: "https://i.ytimg.com/vi/HXV3zeQKqGY/hqdefault.jpg",
  uploadDate: "2026-01-01",
  path: "/library/sql-full-course",
  contentUrl: "https://www.youtube.com/watch?v=HXV3zeQKqGY",
  embedUrl: "https://www.youtube-nocookie.com/embed/HXV3zeQKqGY",
  publisherName: "freeCodeCamp.org",
};

describe("VideoObject JSON-LD", () => {
  test("emits an ISO 8601 duration when the runtime is known", () => {
    const node = videoObjectJsonLd({ ...baseVideo, durationSeconds: 15639 });
    expect(node.duration).toBe("PT4H20M39S");
  });

  test("handles a sub-hour runtime", () => {
    const node = videoObjectJsonLd({ ...baseVideo, durationSeconds: 9480 });
    expect(node.duration).toBe("PT2H38M");
  });

  test("omits duration when the runtime is unknown", () => {
    const node = videoObjectJsonLd(baseVideo);
    expect(node).not.toHaveProperty("duration");
  });

  test("keeps the required video fields", () => {
    const node = videoObjectJsonLd({ ...baseVideo, durationSeconds: 60 });
    expect(node["@type"]).toBe("VideoObject");
    expect(node.uploadDate).toBe("2026-01-01");
    expect(node.embedUrl).toBe("https://www.youtube-nocookie.com/embed/HXV3zeQKqGY");
    expect(node.publisher).toEqual({ "@type": "Organization", name: "freeCodeCamp.org" });
  });
});

describe("FAQPage JSON-LD", () => {
  test("maps every question to a Question with an accepted answer", () => {
    const node = faqPageJsonLd([
      { question: "Is BlackStudy free?", answer: "Yes." },
      { question: "Do I need an account?", answer: "No for reading." },
    ]);
    expect(node["@type"]).toBe("FAQPage");
    const items = node.mainEntity as Array<Record<string, unknown>>;
    expect(items).toHaveLength(2);
    expect(items[0]).toEqual({
      "@type": "Question",
      name: "Is BlackStudy free?",
      acceptedAnswer: { "@type": "Answer", text: "Yes." },
    });
  });
});
