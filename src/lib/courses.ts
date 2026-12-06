/**
 * The courses the site can serve today, plus the two announced next. Live
 * courses have cards on the home page; "soon" rows are visible in the picker
 * but disabled, so nobody taps into an empty page. Add a course here (and a
 * card set in `src/app/(site)/page.tsx`) to grow the list.
 */
import { slugify } from "@/lib/utils";

export type CourseId = "bca" | "cbse-12" | "cbse-10" | "btech" | "bcom-llb";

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

/**
 * Catalogue directories are keyed by a slug of the programme name, so a new
 * programme needs no registration: "B.Com (Hons)" becomes "bcom-hons".
 */
export function programmeSlug(name: string): string {
  return slugify(name);
}

/** Curated CBSE Class 12 pages are not database subjects; this is their identity. */
export const CBSE_PROGRAMME = {
  slug: "class-12-cbse",
  name: "Class 12 · CBSE",
  shortName: "Class 12 CBSE",
} as const;

/** Curated Class 10 CBSE catalogue identity (Maths is seeded in D1). */
export const CLASS10_PROGRAMME = {
  slug: "class-10-cbse",
  name: "Class 10 CBSE",
  shortName: "Class 10 CBSE",
} as const;
