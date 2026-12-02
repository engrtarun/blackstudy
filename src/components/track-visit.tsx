"use client";

import { useEffect } from "react";
import { trackVisit, type SavedResource } from "@/lib/shelf";

export function TrackVisit({ resource }: { resource: Omit<SavedResource, "savedAt"> }) {
  useEffect(() => {
    trackVisit(resource);
  }, [resource]);

  return null;
}
