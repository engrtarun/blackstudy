"use client";

import { useSyncExternalStore } from "react";
import { courseById, type CourseId } from "@/lib/courses";

const KEY = "blackstudy.course.v1";
const EVENT = "blackstudy:course";
const PICKED_EVENT = "blackstudy:course-picked";

// Cached snapshot for useSyncExternalStore: getSnapshot must return the same
// reference between writes (a fresh read every call re-renders in a loop).
// Same pattern as src/lib/shelf.ts.
let cache: CourseId | null = null;
let primed = false;

function isValidCourseId(raw: string | null): raw is CourseId {
  if (!raw || !/^[a-z0-9-]{2,64}$/.test(raw)) return false;
  const staticEntry = courseById.get(raw);
  if (staticEntry) return staticEntry.status === "live";
  return true;
}

function read(): CourseId | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    return isValidCourseId(raw) ? raw : null;
  } catch {
    return null;
  }
}

function prime() {
  if (primed || typeof window === "undefined") return;
  cache = read();
  primed = true;
}

export function getCourseSnapshot(): CourseId | null {
  prime();
  return cache;
}

/** Server snapshot: null, so hydration matches the server render. */
export function getServerCourseSnapshot(): CourseId | null {
  return null;
}

export function setCourse(next: CourseId | null) {
  if (typeof window === "undefined") return;
  const value = isValidCourseId(next) ? next : null;
  const changed = cache !== value;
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
    cache = read();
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
  return useSyncExternalStore(
    subscribeToCourse,
    getCourseSnapshot,
    getServerCourseSnapshot,
  );
}
