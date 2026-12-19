"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { DIARY_LEAVE_COOKIE, DIARY_OPEN_COOKIE } from "@/lib/diary-auto-lock";

const LOCK_ENDPOINT = "/api/diary/lock";

function markLeftInCookie() {
  // The next document request carries this marker, so the server can close
  // the book before rendering even if the unload beacon is still in flight.
  document.cookie = `${DIARY_LEAVE_COOKIE}=1; path=/; SameSite=Lax; Max-Age=120`;
}

function clearUnlockHandoff() {
  // The server already used this marker to let the post-unlock load render an
  // open book. Dropping it here makes the next refresh a plain load again.
  document.cookie = `${DIARY_OPEN_COOKIE}=; path=/; SameSite=Lax; Max-Age=0`;
}

function isDiaryPath(path: string) {
  return path === "/diary" || path.startsWith("/diary/");
}

function isGatePath(path: string) {
  return path === "/diary/unlock";
}

function requestLock() {
  void fetch(LOCK_ENDPOINT, {
    method: "POST",
    credentials: "same-origin",
    keepalive: true,
  }).catch(() => undefined);
}

/**
 * Listens for the moments the reader leaves the diary. The server still owns
 * the rule: it closes the book only when the chosen close time is "the moment
 * I leave". Timed modes ignore these signals, so this component never needs
 * the setting itself and adds nothing to the page tree.
 */
export function DiaryAutoLockWatcher() {
  const pathname = usePathname();
  const previous = useRef(pathname);

  useEffect(() => {
    if (isDiaryPath(pathname) && !isGatePath(pathname)) clearUnlockHandoff();

    const from = previous.current;
    previous.current = pathname;

    // The gate is part of the diary; opening the book from it is not leaving.
    if (isGatePath(from)) return;
    if (isDiaryPath(from) && !isDiaryPath(pathname)) {
      markLeftInCookie();
      requestLock();
    }
  }, [pathname]);

  useEffect(() => {
    function onPageHide(event: PageTransitionEvent) {
      // A back/forward-cache freeze keeps the page alive; no leave happened.
      if (event.persisted) return;
      if (!isDiaryPath(window.location.pathname) || isGatePath(window.location.pathname)) return;
      markLeftInCookie();
      // `sendBeacon` is the only request browsers reliably send during unload.
      navigator.sendBeacon(LOCK_ENDPOINT, new Blob([], { type: "application/json" }));
    }

    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, []);

  return null;
}
