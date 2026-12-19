export type FeedCardKind = "article" | "subject" | "resource" | "programme" | "exam";

export type FeedResourceSubtype = "note" | "paper" | "video" | "resource";

/** Mirrors SavedResource minus savedAt — what shelf.toggleBookmark stores. */
export type FeedSavePayload = {
  slug: string;
  title: string;
  kind: string;
  subjectName: string;
  subjectCode: string;
  semester: number;
};

export type FeedCardItem = {
  id: string;
  kind: FeedCardKind;
  /** Optional subtype for resource cards so shared subject covers look distinct. */
  resourceKind?: FeedResourceSubtype;
  title: string;
  href: string;
  /** 16:9 cover. Absence renders a typographic cover, never a broken image. */
  image?: string;
  /** Small line under the title: code, count, date, reading time. */
  meta?: string;
  /** One or two lines for the hover-expanded preview card. */
  description?: string;
  /** Chip drawn on the media, e.g. "NOTES", "SEM 3". */
  badge?: string;
  /** Searchable code (e.g. subject code / paper code). */
  code?: string;
  /** ISO date string for sorting by newest. */
  sortDate?: string;
  /** Material count for sorting by most material. */
  materialCount?: number;
  /** Present only for items the Saved shelf can actually hold. */
  save?: FeedSavePayload;
};

export type FeedHeroSlide = {
  id: string;
  eyebrow: string;
  title: string;
  dek: string;
  href: string;
  cta: string;
  image?: string;
  meta?: string;
  /** Rating-style chip at the hero's bottom-right, e.g. "ARTICLE", "SEM 3". */
  chip?: string;
  save?: FeedSavePayload;
  /** Locally hosted mp4 (e.g. `/videos/hero/…`) played muted behind the copy;
   *  `image` stays as the poster/fallback. The slide is held until the video
   *  ends, then the carousel advances. */
  video?: string;
};
