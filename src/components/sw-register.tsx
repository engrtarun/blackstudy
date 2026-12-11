"use client";

import { useEffect } from "react";
import { authGeneration } from "@/lib/cache/auth-gen";

/**
 * Registers the IndexedDB-backed service worker (`public/sw.js`) and keeps
 * its auth generation current.
 *
 * The worker caches hard navigations and hashed `/_next/static` assets so
 * repeat visits skip the Cloudflare Worker entirely. Session isolation works
 * by folding `bs_auth_gen` into document cache keys; the page pushes the
 * current value on load and re-pushes it whenever `blackstudy:auth-changed`
 * fires (login, logout, profile edit), which also drops cached documents so
 * the next navigation re-renders on the server.
 *
 * Production only: dev keeps the uncached path so HMR and fresh builds are
 * never served from a stale worker.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    let disposed = false;

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch(() => undefined); // fail-soft: the site works without the worker

    const push = () => {
      const controller = navigator.serviceWorker?.controller;
      controller?.postMessage({ type: "auth-gen", gen: authGeneration() });
    };

    navigator.serviceWorker.ready
      .then((reg) => reg.active?.postMessage({ type: "auth-gen", gen: authGeneration() }))
      .catch(() => undefined);

    const handleChanged = () => {
      if (disposed) return;
      push();
      navigator.serviceWorker?.controller?.postMessage({ type: "auth-changed" });
    };
    window.addEventListener("blackstudy:auth-changed", handleChanged);

    return () => {
      disposed = true;
      window.removeEventListener("blackstudy:auth-changed", handleChanged);
    };
  }, []);

  return null;
}
