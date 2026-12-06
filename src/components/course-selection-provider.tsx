"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { CourseId } from "@/lib/courses";
import { CourseSelectionContext } from "@/lib/course-selection-context";
import { onCoursePicked } from "@/lib/course-selection";

export function CourseSelectionProvider({
  initialCourse,
  children,
}: {
  initialCourse: CourseId | null;
  children: ReactNode;
}) {
  const router = useRouter();

  useEffect(
    () => onCoursePicked(() => router.refresh()),
    [router],
  );

  return (
    <CourseSelectionContext.Provider value={initialCourse}>
      {children}
    </CourseSelectionContext.Provider>
  );
}
