/**
 * The courses the site can serve today, plus the two announced next. Live
 * courses have cards on the home page; "soon" rows are visible in the picker
 * but disabled, so nobody taps into an empty page. Add a course here (and a
 * card set in `src/app/(site)/page.tsx`) to grow the list.
 */
export type CourseId = "bca" | "cbse-12" | "btech" | "bcom-llb";

export type Course = {
  id: CourseId;
  /** The word as it should read inside the headline sentence. */
  label: string;
  status: "live" | "soon";
};

export const courses: Course[] = [
  { id: "bca", label: "BCA", status: "live" },
  { id: "cbse-12", label: "Class 12 CBSE", status: "live" },
  { id: "btech", label: "B.Tech", status: "soon" },
  { id: "bcom-llb", label: "BCOM LLB", status: "soon" },
];

export const courseById = new Map(courses.map((course) => [course.id, course]));
