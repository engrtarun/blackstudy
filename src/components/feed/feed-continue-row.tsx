"use client";

import { useSyncExternalStore } from "react";
import { getRecentSnapshot, subscribeToShelf, type SavedResource } from "@/lib/shelf";
import { FeedRow } from "./feed-row";
import type { FeedCardItem } from "./feed-types";

// Stable server snapshot: useSyncExternalStore compares references, and a fresh
// [] on every render would loop.
const EMPTY: SavedResource[] = [];

/** Locally stored visit history, so the shelf opens where the reader left off. */
export function FeedContinueRow() {
  const recent = useSyncExternalStore(subscribeToShelf, getRecentSnapshot, () => EMPTY);

  if (recent.length === 0) return null;

  const items: FeedCardItem[] = recent.slice(0, 12).map((entry) => ({
    id: `recent-${entry.slug}`,
    kind: entry.kind === "article" ? "article" : "resource",
    title: entry.title,
    href: entry.kind === "article" ? `/articles/${entry.slug}` : `/library/${entry.slug}`,
    badge: entry.kind.toUpperCase(),
    meta: entry.subjectName || undefined,
    save: {
      slug: entry.slug,
      title: entry.title,
      kind: entry.kind,
      subjectName: entry.subjectName,
      subjectCode: entry.subjectCode,
      semester: entry.semester,
    },
  }));

  return <FeedRow label="Continue reading" items={items} />;
}
