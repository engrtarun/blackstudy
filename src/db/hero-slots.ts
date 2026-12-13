import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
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

/**
 * Swap the contents of two hero slots so the admin can reorder the billboard
 * without retyping every field. Positions stay fixed 1..9; only the copy
 * (and its auto source or video) moves.
 */
export async function swapHeroSlots(a: number, b: number): Promise<void> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(heroSlots)
    .where(inArray(heroSlots.position, [a, b]));
  const rowA = rows.find((row) => row.position === a);
  const rowB = rows.find((row) => row.position === b);
  if (!rowA || !rowB) return;
  const now = new Date().toISOString();
  const content = (row: HeroSlotRow) => ({
    enabled: row.enabled,
    source: row.source,
    autoKey: row.autoKey,
    eyebrow: row.eyebrow,
    title: row.title,
    dek: row.dek,
    href: row.href,
    cta: row.cta,
    imageUrl: row.imageUrl,
    videoUrl: row.videoUrl,
    chip: row.chip,
    meta: row.meta,
  });
  await db.batch([
    db.update(heroSlots).set({ ...content(rowB), updatedAt: now }).where(eq(heroSlots.position, a)),
    db.update(heroSlots).set({ ...content(rowA), updatedAt: now }).where(eq(heroSlots.position, b)),
  ]);
}
