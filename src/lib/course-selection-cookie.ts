import { courseById, type CourseId } from "@/lib/courses";

export const COURSE_SELECTION_COOKIE = "blackstudy.course.v1";
export const COURSE_SELECTION_MAX_AGE = 60 * 60 * 24 * 365;

export function parseCourseId(raw: string | null | undefined): CourseId | null {
  if (!raw || !/^[a-z0-9-]{2,64}$/.test(raw)) return null;
  const staticEntry = courseById.get(raw);
  if (staticEntry && staticEntry.status !== "live") return null;
  return raw;
}
