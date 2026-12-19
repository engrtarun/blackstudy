import { courseIdFromProgrammeSlug, programmeSlug } from "@/lib/courses";

/**
 * Matches a DB programme label (e.g. "BCA", "Class 12 · CBSE", "Class 10 CBSE")
 * against the user's selected course cookie ID (`bca`, `cbse-12`, `cbse-10`, ...).
 */
export function matchesSelectedCourse(
  programme: string | null | undefined,
  selectedCourse: string | null | undefined,
): boolean {
  if (!programme || !selectedCourse) return false;
  const slug = programmeSlug(programme);
  const normalized = courseIdFromProgrammeSlug(slug);
  if (normalized === selectedCourse) return true;
  if (selectedCourse === "cbse-12" && slug.includes("class-12")) return true;
  if (selectedCourse === "cbse-10" && slug.includes("class-10")) return true;
  return slug === selectedCourse;
}

/**
 * Stable sort that floats items matching the user's selected course to the
 * front while preserving relative order inside both groups.
 */
export function prioritizeByCourse<T>(
  items: readonly T[],
  selectedCourse: string | null | undefined,
  isMatch: (item: T) => boolean,
): T[] {
  if (!selectedCourse || items.length <= 1) return [...items];
  const preferred: T[] = [];
  const rest: T[] = [];
  for (const item of items) {
    if (isMatch(item)) preferred.push(item);
    else rest.push(item);
  }
  return preferred.length > 0 ? [...preferred, ...rest] : [...items];
}
