/*
 * Desktop-only light/dark theme store.
 *
 * The site is designed dark-first, so "dark" is the default on every visit
 * until the reader picks otherwise. The choice is stored on this device and
 * written to <html data-theme> before first paint by the inline script in the
 * root layout — the switch must never flash the wrong surface.
 *
 * Theme is intentionally a desktop feature: the CSS tokens only change above
 * 1024px and the switch is not rendered at all below that. A phone that shares
 * a browser profile with a desktop therefore still gets the dark site.
 */

export type SiteTheme = "dark" | "light";

export const THEME_STORAGE_KEY = "blackstudy:pc-theme";

const THEME_CHANGE_EVENT = "blackstudy:theme-change";

let currentTheme: SiteTheme = "dark";
let initialized = false;
let transitionTimer: number | null = null;
let pageFlipTimer: number | null = null;

/**
 * The switch owns the first ~0.5s: it flips its own skin from React state and
 * animates the knob. Repainting the whole page at the same instant costs
 * 150-400ms of style recalc on a long homepage, which froze the GSAP travel
 * and made the switch look like it teleported. The page surface crosses over
 * one beat later, while the lens is settling.
 */
const PAGE_FLIP_DELAY_MS = 400;

export function isSiteTheme(value: unknown): value is SiteTheme {
  return value === "dark" || value === "light";
}

function readDocumentTheme(): SiteTheme {
  if (typeof document === "undefined") return "dark";
  const value = document.documentElement.dataset.theme;
  return isSiteTheme(value) ? value : "dark";
}

function ensureInitialized() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  currentTheme = readDocumentTheme();
}

export function getThemeSnapshot(): SiteTheme {
  ensureInitialized();
  return currentTheme;
}

/** Server render always starts dark so hydration matches the static shell. */
export function getServerThemeSnapshot(): SiteTheme {
  return "dark";
}

function cancelPendingFlip() {
  if (pageFlipTimer === null) return;
  window.clearTimeout(pageFlipTimer);
  pageFlipTimer = null;
}

export function subscribeToTheme(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const onLocalChange = () => onStoreChange();

  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
    const next = isSiteTheme(event.newValue) ? event.newValue : readDocumentTheme();
    if (next === currentTheme) return;
    currentTheme = next;
    // Another tab owns this change; this tab has no switch timeline to
    // protect, so it can paint immediately.
    cancelPendingFlip();
    applyThemeToDocument(next, { animate: true });
    onStoreChange();
  };

  window.addEventListener(THEME_CHANGE_EVENT, onLocalChange);
  window.addEventListener("storage", onStorage);

  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onLocalChange);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * Paint the theme on <html>. `animate` adds a short class that lets the page
 * surfaces cross-fade; the switch itself owns its own GSAP timeline.
 */
export function applyThemeToDocument(
  theme: SiteTheme,
  { animate = false }: { animate?: boolean } = {},
) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;

  if (animate) {
    root.classList.add("theme-flipping");
    if (transitionTimer !== null) window.clearTimeout(transitionTimer);
    transitionTimer = window.setTimeout(() => {
      root.classList.remove("theme-flipping");
      transitionTimer = null;
    }, 460);
  }

  root.dataset.theme = theme;
}

function persistTheme(theme: SiteTheme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Private mode / blocked storage: the in-memory choice still works for
    // this tab, it just will not survive a reload.
  }
}

export function setTheme(next: SiteTheme) {
  if (typeof window === "undefined" || !isSiteTheme(next)) return;

  const changed = currentTheme !== next;
  currentTheme = next;
  persistTheme(next);

  if (!changed) return;

  // 1. Notify the UI now. The switch reads this render and flips its own
  //    skin + starts the GSAP travel without waiting for a page repaint.
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));

  // Reduced motion has no travel to protect, so paint the page immediately.
  // A 60ms beat still lets the switch paint its end state first instead of
  // flipping under a knob that has not jumped yet.
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  cancelPendingFlip();
  pageFlipTimer = window.setTimeout(() => {
    pageFlipTimer = null;
    applyThemeToDocument(next, { animate: !reduced });
  }, reduced ? 60 : PAGE_FLIP_DELAY_MS);
}
