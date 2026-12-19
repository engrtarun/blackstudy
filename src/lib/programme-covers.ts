/**
 * Professional editorial covers for academic programmes on /feed,
 * /feed/programmes, and /courses. Any newly added DB programme without a
 * dedicated image automatically falls back cleanly in FeedCard.
 */
export const programmeCovers: Record<string, string> = {
  bca: "/programmes/bca.jpg",
  "class-12-cbse": "/programmes/class-12-cbse.jpg",
  "class-10-cbse": "/programmes/class-10-cbse.jpg",
};

export function programmeCoverFor(slug: string | null | undefined): string | undefined {
  if (!slug) return undefined;
  return programmeCovers[slug.toLowerCase()];
}
