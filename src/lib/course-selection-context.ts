"use client";

import { createContext, useContext } from "react";
import type { CourseId } from "@/lib/courses";

export const CourseSelectionContext = createContext<CourseId | null>(null);

export function useInitialCourseSelection(): CourseId | null {
  return useContext(CourseSelectionContext);
}
