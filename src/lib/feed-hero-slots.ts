import type { FeedHeroSlide } from "@/components/feed/feed-types";

/**
 * Pure slot logic for the /feed hero billboard. Nine fixed positions, each
 * either an `auto` source the feed already knows how to resolve or a
 * `custom` row the admin writes by hand (optionally with a local video).
 * No server imports here so the resolution rules stay unit-testable.
 */

/** The billboard has nine fixed positions; nothing renders past it. */
export const HERO_SLOT_COUNT = 9;

/** Auto sources the feed resolves from its own queries. */
export const HERO_AUTO_KEYS = [
  "featured",
  "exam",
  "fresh",
  "subject",
  "resource",
  "programme",
  "review",
  "subjectNext",
] as const;

export type HeroAutoKey = (typeof HERO_AUTO_KEYS)[number];

/** Row shape of `hero_slots` as the feed reads it (matches HeroSlotRow). */
export type HeroSlotInput = {
  position: number;
  enabled: boolean;
  source: "auto" | "custom";
  autoKey: string | null;
  eyebrow: string | null;
  title: string | null;
  dek: string | null;
  href: string | null;
  cta: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
  chip: string | null;
  meta: string | null;
};

/** What the page could resolve for each auto source this request. */
export type HeroAutoSlides = Partial<Record<HeroAutoKey, FeedHeroSlide | null>>;

/** Canonical order used when the slots table has no rows at all. */
export function defaultHeroSlides(auto: HeroAutoSlides): FeedHeroSlide[] {
  return HERO_AUTO_KEYS.map((key) => auto[key]).filter(
    (slide): slide is FeedHeroSlide => Boolean(slide),
  );
}

function customSlide(slot: HeroSlotInput): FeedHeroSlide | null {
  const title = slot.title?.trim();
  const href = slot.href?.trim();
  // An empty custom slot (fresh seed, admin mid-edit) renders nothing.
  if (!title || !href) return null;
  return {
    id: `slot-${slot.position}`,
    eyebrow: slot.eyebrow?.trim() || "Featured",
    title,
    dek: slot.dek?.trim() || "",
    href,
    cta: slot.cta?.trim() || "Open",
    image: slot.imageUrl || undefined,
    video: slot.videoUrl || undefined,
    meta: slot.meta || undefined,
    chip: slot.chip || undefined,
  };
}

/**
 * Resolve the enabled slots, in position order, into at most
 * HERO_SLOT_COUNT slides. Unresolvable auto sources, empty custom slots and
 * duplicate ids are skipped; an empty table falls back to the auto defaults
 * so a DB that has not seen migration 0033 still renders a full wall.
 */
export function buildHeroSlides(
  slots: HeroSlotInput[],
  auto: HeroAutoSlides,
): FeedHeroSlide[] {
  if (slots.length === 0) return defaultHeroSlides(auto);

  const seen = new Set<string>();
  const slides: FeedHeroSlide[] = [];
  const ordered = [...slots].sort((a, b) => a.position - b.position);

  for (const slot of ordered) {
    if (!slot.enabled) continue;
    const slide =
      slot.source === "auto"
        ? (slot.autoKey ? auto[slot.autoKey as HeroAutoKey] : undefined) ?? null
        : customSlide(slot);
    if (!slide || seen.has(slide.id)) continue;
    seen.add(slide.id);
    slides.push(slide);
    if (slides.length >= HERO_SLOT_COUNT) break;
  }
  return slides;
}
