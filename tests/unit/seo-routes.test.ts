import { describe, expect, test } from "bun:test";
import { PRIVATE_PATHS, STATIC_SEO_ROUTES } from "../../src/lib/seo/site";

const paths: readonly string[] = STATIC_SEO_ROUTES.map((route) => route.path);
const privatePaths: readonly string[] = PRIVATE_PATHS;

const publicHubs: readonly string[] = [
  "/",
  "/feed",
  "/courses",
  "/subjects",
  "/library",
  "/articles",
  "/exams",
  "/videos",
  "/resources",
];

describe("static SEO routes", () => {
  test("lists every public hub page", () => {
    for (const path of publicHubs) {
      expect(paths).toContain(path);
    }
  });

  test("never lists a private path", () => {
    for (const path of paths) {
      expect(privatePaths).not.toContain(path);
    }
  });
});
