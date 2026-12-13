import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { getDb } from "./index";
import { feedPromos, type FeedPromoRow } from "./schema";

export type { FeedPromoRow };

/** Every promo in display order, enabled or not — the admin edits all rows. */
export async function listFeedPromos(): Promise<FeedPromoRow[]> {
  const db = await getDb();
  return db
    .select()
    .from(feedPromos)
    .orderBy(asc(feedPromos.position), asc(feedPromos.id));
}

export type FeedPromoDraft = {
  /** Existing row to update; omit to add a new promo. */
  id?: number;
  position: number;
  enabled: boolean;
  href: string;
  eyebrow: string;
  title: string;
  blurb: string;
  cta: string;
  caption: string | null;
  imageUrl: string | null;
};

/** Insert a new promo or update the fields of an existing one. */
export async function saveFeedPromo(draft: FeedPromoDraft): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  if (draft.id) {
    const { id, ...values } = draft;
    await db
      .update(feedPromos)
      .set({ ...values, updatedAt: now })
      .where(eq(feedPromos.id, id));
    return;
  }
  await db.insert(feedPromos).values({ ...draft, updatedAt: now });
}

export async function deleteFeedPromo(id: number): Promise<void> {
  const db = await getDb();
  await db.delete(feedPromos).where(eq(feedPromos.id, id));
}

/**
 * Swap the display order of two promos without touching their copy. A plain
 * two-row update is safe because promo positions are not unique.
 */
export async function swapFeedPromoPositions(a: number, b: number): Promise<void> {
  const db = await getDb();
  const rows = await db.select().from(feedPromos).where(inArray(feedPromos.id, [a, b]));
  const rowA = rows.find((row) => row.id === a);
  const rowB = rows.find((row) => row.id === b);
  if (!rowA || !rowB) return;
  const now = new Date().toISOString();
  await db.batch([
    db
      .update(feedPromos)
      .set({ position: rowB.position, updatedAt: now })
      .where(eq(feedPromos.id, a)),
    db
      .update(feedPromos)
      .set({ position: rowA.position, updatedAt: now })
      .where(eq(feedPromos.id, b)),
  ]);
}
