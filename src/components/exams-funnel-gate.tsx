"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

const FLAG = "bs_exams_funnel";

/** Account and payment screens keep their own job: the funnel never eats them. */
const BYPASS = ["/subscription", "/login", "/signup", "/forgot-password", "/reset-password"];

/**
 * Exits from /exams open /subscription once.
 *
 * Reaching /exams arms a per-tab flag; the next page the visitor picks is
 * swapped for /subscription, with a push (not replace) so the page they
 * actually wanted stays underneath and the sheet's close button can hand it
 * straight back. The flag is consumed on the way out, so /subscription never
 * re-triggers itself, and it dies with the tab.
 */
export function ExamsFunnelGate() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const armed =
      pathname === "/exams" || pathname.startsWith("/exams/");

    try {
      if (armed) {
        sessionStorage.setItem(FLAG, "1");
        return;
      }
      if (sessionStorage.getItem(FLAG) !== "1") return;
      sessionStorage.removeItem(FLAG);
    } catch {
      // Storage can be blocked; the funnel is a nudge, not a gate.
      return;
    }

    if (BYPASS.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
      return;
    }
    router.push("/subscription");
  }, [pathname, router]);

  return null;
}
