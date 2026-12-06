"use client";

import { ReviewRotator, type ReviewEntry } from "@/components/review-rotator";
import { useCourseSelection } from "@/lib/course-selection";

/** First slice of the rotator: ten reviews from the selected course. */
const COURSE_REVIEWS = 10;
/** The home rotator never needs more than this many quotes. */
const TOTAL_REVIEWS = 30;

type LiveCourse = string;

const coursePattern: Record<string, RegExp> = {
  bca: /\bbca\b/i,
  "cbse-12": /\b(?:cbse|class\s*12|12th)\b/i,
  "cbse-10": /\b(?:class\s*10|10th)\b/i,
};

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isFromCourse(review: ReviewEntry, course: LiveCourse) {
  if (!review.course) return false;
  const known = coursePattern[course];
  if (known) return known.test(review.course);
  const spaced = escapeRegex(course.replace(/-/g, " "));
  return new RegExp(spaced, "i").test(review.course);
}

/** FNV-1a: stable order per course, so a re-render never reshuffles. */
function score(id: string, salt: string) {
  const text = `${salt}:${id}`;
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function shuffled(items: ReviewEntry[], course: LiveCourse) {
  return [...items].sort((a, b) => score(a.id, course) - score(b.id, course));
}

/**
 * Ten from the selected course first, then the latest twenty from the rest.
 * Real reviews always outrank starter copy; the starter set only fills the
 * gaps, so the same 30-slot shape works with 2 reviews or 500.
 */
function orderReviews(items: ReviewEntry[], course: LiveCourse | null) {
  const rankVerified = (list: ReviewEntry[]) =>
    [...list].sort((a, b) => (b.verified ? 1 : 0) - (a.verified ? 1 : 0));

  if (!course) {
    const real = rankVerified(items.filter((review) => !review.sample));
    const samples = items.filter((review) => review.sample);
    return [...real, ...samples].slice(0, TOTAL_REVIEWS);
  }

  const mine = items.filter((review) => isFromCourse(review, course));
  const others = items.filter((review) => !isFromCourse(review, course));

  const mineReal = rankVerified(mine.filter((review) => !review.sample));
  const mineSample = mine.filter((review) => review.sample);
  const otherReal = rankVerified(others.filter((review) => !review.sample));
  const otherSample = others.filter((review) => review.sample);

  const first = [...mineReal, ...mineSample].slice(0, COURSE_REVIEWS);
  const chosen = new Set(first.map((review) => review.id));

  const fill = [
    ...otherReal,
    ...shuffled(otherSample, course),
    ...shuffled(
      mineSample.filter((review) => !chosen.has(review.id)),
      course,
    ),
  ]
    .filter((review) => !chosen.has(review.id))
    .slice(0, TOTAL_REVIEWS - first.length);

  return [...first, ...fill];
}

export function HomeReviews({ items }: { items: ReviewEntry[] }) {
  const selected = useCourseSelection();
  const ordered = orderReviews(items, selected);

  if (ordered.length === 0) return null;
  return <ReviewRotator key={selected ?? "all-courses"} items={ordered} />;
}
