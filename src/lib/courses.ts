/**
 * Curated courses plus live programmes discovered dynamically from D1.
 * Every course in D1 is first-class across filters, switcher, reviews, and APIs.
 */
import { slugify } from "@/lib/utils";

export type BuiltInCourseId = "bca" | "cbse-12" | "cbse-10" | "btech" | "bcom-llb";
export type CourseId = string;

export type Course = {
  id: CourseId;
  /** The word as it should read inside the headline sentence. */
  label: string;
  status: "live" | "soon";
};

export const courses: Course[] = [
  { id: "bca", label: "BCA", status: "live" },
  { id: "cbse-12", label: "Class 12 CBSE", status: "live" },
  { id: "cbse-10", label: "Class 10 CBSE", status: "live" },
  { id: "btech", label: "B.Tech", status: "soon" },
  { id: "bcom-llb", label: "BCOM LLB", status: "soon" },
];

export const courseById = new Map(courses.map((course) => [course.id, course]));

export function programmeSlug(name: string): string {
  return slugify(name);
}

/** Curated CBSE Class 12 pages are not database subjects; this is their identity. */
export const CBSE_PROGRAMME = {
  slug: "class-12-cbse",
  name: "Class 12 · CBSE",
  shortName: "Class 12 CBSE",
} as const;

/** Curated Class 10 CBSE catalogue identity (curated + seeded in D1). */
export const CLASS10_PROGRAMME = {
  slug: "class-10-cbse",
  name: "Class 10 CBSE",
  shortName: "Class 10 CBSE",
} as const;

/** Maps curated home switcher IDs to catalogue route slugs and vice versa. */
export function courseIdFromProgrammeSlug(slug: string): string {
  if (slug === CBSE_PROGRAMME.slug) return "cbse-12";
  if (slug === CLASS10_PROGRAMME.slug) return "cbse-10";
  return slug;
}

export function resolveCourseLabel(id: string | null): string | undefined {
  if (!id) return undefined;
  const known = courseById.get(id);
  if (known) return known.label;
  return id
    .split("-")
    .map((part) => (part.length <= 3 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1)))
    .join(" ");
}

/**
 * Merges static curated courses with live D1 programmes so newly added courses
 * appear immediately in the home picker without replacing curated entries.
 */
export function buildAvailableCourses(
  programmes: { slug: string; name: string }[],
): Course[] {
  const merged = new Map<string, Course>();
  for (const item of courses) {
    if (item.status === "live") {
      merged.set(item.id, item);
    }
  }
  for (const prog of programmes) {
    const id = courseIdFromProgrammeSlug(prog.slug);
    if (!merged.has(id)) {
      merged.set(id, { id, label: prog.name, status: "live" });
    }
  }
  for (const item of courses) {
    if (item.status === "soon" && !merged.has(item.id)) {
      merged.set(item.id, item);
    }
  }
  return [...merged.values()];
}
