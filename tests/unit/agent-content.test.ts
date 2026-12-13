import { describe, expect, test } from "bun:test";
import { articleDescription } from "../../src/lib/agent-content";
import { SITE_DESCRIPTION } from "../../src/lib/seo/site";

type Article = Parameters<typeof articleDescription>[0];

function article(overrides: Partial<Article> = {}): Article {
  return {
    title: "DBMS normalization",
    summary:
      "DBMS normalization: This guide walks through first, second and third normal form with worked BCA examples.",
    metaDescription: null,
    ...overrides,
  };
}

describe("articleDescription", () => {
  test("drops the repeated title and keeps the first real sentence", () => {
    expect(articleDescription(article())).toBe(
      "This guide walks through first, second and third normal form with worked BCA examples.",
    );
  });

  test("prefers an editor-written meta description", () => {
    expect(
      articleDescription(
        article({ metaDescription: "A short custom description for the DBMS article." }),
      ),
    ).toBe("A short custom description for the DBMS article.");
  });

  test("replaces an embed-URL summary with the site description", () => {
    const embed =
      "https://www.youtube nocookie.com/embed/SOZYiL7Na8Y?playsinline=1&rel=0 " +
      "https://www.youtube nocookie.com/embed/SOZYiL7Na8Y?playsinline=1&rel=0";
    expect(articleDescription(article({ title: "Test", summary: embed }))).toBe(
      SITE_DESCRIPTION,
    );
  });

  test("strips a pasted URL and markup but keeps the prose", () => {
    expect(
      articleDescription(
        article({
          title: "Normalization",
          summary:
            "https://youtu.be/abc123 <p>This guide walks through database normalization with worked examples.</p>",
        }),
      ),
    ).toBe("This guide walks through database normalization with worked examples.");
  });

  test("never exceeds the requested length", () => {
    const value = articleDescription(article(), 80);
    expect(value.length).toBeLessThanOrEqual(80);
    expect(value.length).toBeGreaterThan(0);
  });
});
