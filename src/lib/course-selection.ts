"use client";

import { useSyncExternalStore } from "react";
import type { CourseId } from "@/lib/courses";
import { useInitialCourseSelection } from "@/lib/course-selection-context";
import {
  COURSE_SELECTION_COOKIE,
  COURSE_SELECTION_MAX_AGE,
  parseCourseId,
} from "@/lib/course-selection-cookie";

const KEY = COURSE_SELECTION_COOKIE;
const EVENT = "blackstudy:course";
const PICKED_EVENT = "blackstudy:course-picked";

// Cached snapshot for useSyncExternalStore: getSnapshot must return the same
// reference between writes (a fresh read every call re-renders in a loop).
// Same pattern as src/lib/shelf.ts.
let cache: CourseId | null = null;
let primed = false;

function readCookie(): CourseId | null {
  if (typeof document === "undefined") return null;
  const prefix = `${COURSE_SELECTION_COOKIE}=`;
  const item = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return parseCourseId(item?.slice(prefix.length));
}

function writeCookie(value: CourseId | null) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  const maxAge = value ? COURSE_SELECTION_MAX_AGE : 0;
  document.cookie = `${COURSE_SELECTION_COOKIE}=${value ?? ""}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
  if (readCookie() !== value) {
    throw new Error("Could not save the course selection cookie.");
  }
}

function prime() {
  if (primed || typeof window === "undefined") return;
  cache = readCookie();
  primed = true;
}

export function getCourseSnapshot(): CourseId | null {
  prime();
  return cache;
}

export function setCourse(next: CourseId | null) {
  if (typeof window === "undefined") return;
  prime();
  const value = parseCourseId(next);
  const changed = cache !== value;

  writeCookie(value);
  try {
    if (value) window.localStorage.setItem(KEY, value);
    else window.localStorage.removeItem(KEY);
  } catch {
    // Storage can be unavailable in private mode; the choice still applies here.
  }
  cache = value;
  window.dispatchEvent(new Event(EVENT));
  // Only a real change fires the celebration burst — never the first read.
  if (changed) {
    window.dispatchEvent(new CustomEvent(PICKED_EVENT, { detail: value }));
  }
}

export function subscribeToCourse(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => {
    cache = readCookie();
    callback();
  };
  const storage = (event: StorageEvent) => {
    if (event.key === KEY) handler();
  };
  window.addEventListener(EVENT, handler);
  window.addEventListener("storage", storage);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener("storage", storage);
  };
}

/** Fires only for picks made in this tab (not first paint, not other tabs). */
export function onCoursePicked(callback: (course: CourseId | null) => void) {
  if (typeof window === "undefined") return () => {};
  const handler = (event: Event) => {
    callback((event as CustomEvent<CourseId | null>).detail);
  };
  window.addEventListener(PICKED_EVENT, handler);
  return () => window.removeEventListener(PICKED_EVENT, handler);
}

/**
 * Reads the stored choice after hydration and stays in step with picks made
 * elsewhere (other components, other tabs). useSyncExternalStore avoids the
 * mount-effect setState that React now flags as a cascading render.
 */
export function useCourseSelection(): CourseId | null {
  const initialCourse = useInitialCourseSelection();
  return useSyncExternalStore(
    subscribeToCourse,
    getCourseSnapshot,
    () => initialCourse,
  );
}
