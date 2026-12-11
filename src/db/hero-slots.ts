import "server-only";
import { asc } from "drizzle-orm";
import { getDb } from "./index";
import { heroSlots, type HeroSlotRow } from "./schema";

export { HERO_AUTO_KEYS, HERO_SLOT_COUNT } from "@/lib/feed-hero-slots";
export type { HeroAutoKey } from "@/lib/feed-hero-slots";

/** All nine rows in display order, whatever state they are in. */
export async function listHeroSlots(): Promise<HeroSlotRow[]> {
  const db = await getDb();
  return db.select().from(heroSlots).orderBy(asc(heroSlots.position));
}

export type HeroSlotDraft = {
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

/**
 * Insert-or-update one slot. Positions are a fixed 1..9 primary key, so an
 * admin save is always an upsert against that key.
 */
export async function saveHeroSlot(draft: HeroSlotDraft): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  const values = { ...draft, updatedAt: now };
  await db
    .insert(heroSlots)
    .values(values)
    .onConflictDoUpdate({ target: heroSlots.position, set: values });
}

export type { HeroSlotRow };
