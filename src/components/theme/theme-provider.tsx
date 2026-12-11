"use client";

import { useEffect } from "react";
import {
  applyThemeToDocument,
  getThemeSnapshot,
  subscribeToTheme,
} from "@/lib/theme";

/**
 * Re-applies the stored theme on mount. The blocking script in the root layout
 * has already painted the first frame, so this component never causes a
 * light/dark flash.
 *
 * Cross-tab changes are painted by the store's storage listener. The local
 * switch schedules its own page flip after the travel (see `setTheme`), so this
 * provider must not repaint on local changes — subscribing with an empty
 * callback only keeps the storage listener alive on routes without a switch.
 */
export function ThemeProvider() {
  useEffect(() => {
    applyThemeToDocument(getThemeSnapshot(), { animate: false });
    return subscribeToTheme(() => {});
  }, []);

  return null;
}
