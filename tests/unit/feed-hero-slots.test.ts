import { describe, expect, test } from "bun:test";
import type { FeedHeroSlide } from "../../src/components/feed/feed-types";
import {
  HERO_SLOT_COUNT,
  buildHeroSlides,
  defaultHeroSlides,
  type HeroAutoSlides,
  type HeroSlotInput,
} from "../../src/lib/feed-hero-slots";

function autoSlide(id: string): FeedHeroSlide {
  return {
    id,
    eyebrow: "Eyebrow",
    title: `Title ${id}`,
    dek: "Dek",
    href: `/${id}`,
    cta: "Open",
  };
}

function slot(overrides: Partial<HeroSlotInput>): HeroSlotInput {
  return {
    position: 1,
    enabled: true,
    source: "auto",
    autoKey: "featured",
    eyebrow: null,
    title: null,
    dek: null,
    href: null,
    cta: null,
    imageUrl: null,
    videoUrl: null,
    chip: null,
    meta: null,
    ...overrides,
  };
}

const auto: HeroAutoSlides = {
  featured: autoSlide("featured-x"),
  exam: autoSlide("exam-y"),
  fresh: null,
};

describe("buildHeroSlides", () => {
  test("falls back to auto defaults when the slots table is empty", () => {
    const slides = buildHeroSlides([], auto);
    expect(slides.map((slide) => slide.id)).toEqual(["featured-x", "exam-y"]);
    // Unresolvable sources (fresh: null, rest missing) are dropped.
    expect(defaultHeroSlides(auto)).toEqual(slides);
  });

  test("renders enabled slots in position order regardless of input order", () => {
    const slides = buildHeroSlides(
      [
        slot({ position: 3, source: "custom", autoKey: null, title: "Third", href: "/third" }),
        slot({ position: 1, autoKey: "exam" }),
        slot({ position: 2, autoKey: "featured" }),
      ],
      auto,
    );
    expect(slides.map((slide) => slide.id)).toEqual(["exam-y", "featured-x", "slot-3"]);
  });

  test("skips disabled slots, unknown auto keys and empty custom slots", () => {
    const slides = buildHeroSlides(
      [
        slot({ position: 1, enabled: false, autoKey: "featured" }),
        slot({ position: 2, autoKey: "no-such-source" }),
        slot({ position: 3, source: "custom", autoKey: null }),
        slot({ position: 4, source: "custom", autoKey: null, title: "No href yet" }),
        slot({ position: 5, autoKey: "featured" }),
      ],
      auto,
    );
    expect(slides.map((slide) => slide.id)).toEqual(["featured-x"]);
  });

  test("maps custom slot fields onto a slide, with safe defaults", () => {
    const [slide] = buildHeroSlides(
      [
        slot({
          position: 7,
          source: "custom",
          autoKey: null,
          eyebrow: "Just dropped",
          title: "CC Python — official trailer",
          dek: "Watch it here.",
          href: "/subjects/python-programming",
          cta: "Open subject",
          imageUrl: "https://i.ytimg.com/vi/gWCoLK21iR4/maxresdefault.jpg",
          videoUrl: "/videos/hero/cc-python-trailer.mp4",
          chip: "TRAILER",
          meta: "1080p · muted loop",
        }),
      ],
      auto,
    );
    expect(slide).toEqual({
      id: "slot-7",
      eyebrow: "Just dropped",
      title: "CC Python — official trailer",
      dek: "Watch it here.",
      href: "/subjects/python-programming",
      cta: "Open subject",
      image: "https://i.ytimg.com/vi/gWCoLK21iR4/maxresdefault.jpg",
      video: "/videos/hero/cc-python-trailer.mp4",
      chip: "TRAILER",
      meta: "1080p · muted loop",
    });
  });

  test("custom slots fall back to Featured / Open when copy is missing", () => {
    const [slide] = buildHeroSlides(
      [slot({ position: 2, source: "custom", autoKey: null, title: "Bare", href: "/bare" })],
      auto,
    );
    expect(slide?.eyebrow).toBe("Featured");
    expect(slide?.cta).toBe("Open");
    expect(slide?.dek).toBe("");
    expect(slide?.video).toBeUndefined();
  });

  test("dedupes repeated sources and never exceeds nine slides", () => {
    const slots: HeroSlotInput[] = [
      slot({ position: 1, source: "custom", autoKey: null, title: "One", href: "/one" }),
      slot({ position: 2, autoKey: "featured" }),
      slot({ position: 3, autoKey: "featured" }), // same source twice
    ];
    for (let position = 4; position <= 12; position += 1) {
      slots.push(
        slot({ position, source: "custom", autoKey: null, title: `C${position}`, href: `/c${position}` }),
      );
    }
    const slides = buildHeroSlides(slots, auto);
    expect(slides.length).toBe(HERO_SLOT_COUNT);
    expect(new Set(slides.map((item) => item.id)).size).toBe(slides.length);
    expect(slides[1]?.id).toBe("featured-x");
  });
});
