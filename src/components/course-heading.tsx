"use client";

import { useEffect, useRef } from "react";
import { CourseSelect } from "@/components/course-select";
import type { Course } from "@/lib/courses";
import { onCoursePicked } from "@/lib/course-selection";
import { cn } from "@/lib/utils";

/**
 * The home headline with the course slot set into the sentence:
 * "All your [course] subjects, in one place." A real pick (not the first
 * paint, not another tab) fires the one-shot particle burst from the slot;
 * three.js loads only then, and never for reduced motion.
 */
export function CourseHeading({
  className,
  availableCourses,
}: {
  className?: string;
  availableCourses?: Course[];
}) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(
    () =>
      onCoursePicked(() => {
        const host = hostRef.current;
        if (!host) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        if (document.visibilityState === "hidden") return;
        void import("@/components/course-burst").then(({ playCourseBurst }) =>
          playCourseBurst(host),
        );
      }),
    [],
  );

  return (
    <div ref={hostRef} data-course-heading className="relative flex w-full justify-center">
      <h1
        className={cn(
          "max-w-2xl text-center font-serif text-[2.5rem] font-normal leading-[1.06] tracking-[-0.02em] text-paper sm:text-5xl lg:text-6xl",
          className,
        )}
      >
        All your <CourseSelect variant="inline" availableCourses={availableCourses} /> subjects, in one place.
      </h1>
    </div>
  );
}
