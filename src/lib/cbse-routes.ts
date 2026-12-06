/**
 * The pilot CBSE Class 12 pages. Kept as a registry (instead of importing every
 * data module into the sitemap) so a new subject is one line here.
 * `lastReviewed` is the date printed in the page's source log.
 */
export type CbseSubjectRoute = {
  slug: string;
  name: string;
  code: string;
  lastReviewed: string;
};

export const CBSE_SUBJECT_ROUTES: CbseSubjectRoute[] = [
  { slug: "maths", name: "Mathematics", code: "041", lastReviewed: "2026-12-05" },
  { slug: "biology", name: "Biology", code: "044", lastReviewed: "2026-12-05" },
  { slug: "chemistry", name: "Chemistry", code: "043", lastReviewed: "2026-12-05" },
  { slug: "physics", name: "Physics", code: "042", lastReviewed: "2026-12-05" },
  { slug: "english", name: "English Core", code: "301", lastReviewed: "2026-12-05" },
  {
    slug: "computer-science",
    name: "Computer Science",
    code: "083",
    lastReviewed: "2026-12-05",
  },
  { slug: "fine-arts", name: "Fine Arts", code: "049–052", lastReviewed: "2026-12-05" },
];

export function cbseSubjectPath(slug: string) {
  return `/cbse/class-12/${slug}`;
}

/** The parallel Class 10 curated set (Maths, Hindi Course A, English). */
export const CBSE_CLASS10_SUBJECT_ROUTES: CbseSubjectRoute[] = [
  { slug: "maths", name: "Mathematics", code: "041", lastReviewed: "2026-12-06" },
  { slug: "hindi", name: "Hindi Course A", code: "052", lastReviewed: "2026-12-06" },
  {
    slug: "english",
    name: "English Language and Literature",
    code: "184",
    lastReviewed: "2026-12-06",
  },
];

export function cbseClass10SubjectPath(slug: string) {
  return `/cbse/class-10/${slug}`;
}
