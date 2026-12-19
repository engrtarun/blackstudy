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

export type ThemeOrigin = {
  x: number;
  y: number;
};

export const THEME_STORAGE_KEY = "blackstudy:pc-theme";

const THEME_CHANGE_EVENT = "blackstudy:theme-change";

const INK_DURATION_MS = 720;
const INK_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

type ViewTransitionLike = {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition?: () => void;
};

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionLike;
};

let currentTheme: SiteTheme = "dark";
let initialized = false;
let transitionTimer: number | null = null;
let pageFlipTimer: number | null = null;
let inkFrameId: number | null = null;
let inkToken = 0;
let activeViewTransition: ViewTransitionLike | null = null;
let activeRippleEl: HTMLElement | null = null;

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
  if (pageFlipTimer !== null) {
    window.clearTimeout(pageFlipTimer);
    pageFlipTimer = null;
  }
  if (inkFrameId !== null) {
    window.cancelAnimationFrame(inkFrameId);
    inkFrameId = null;
  }
}

function resolveOrigin(origin?: ThemeOrigin): ThemeOrigin {
  if (
    origin &&
    Number.isFinite(origin.x) &&
    Number.isFinite(origin.y)
  ) {
    return origin;
  }
  const switchEl = document.querySelector<HTMLElement>(".liquid-switch");
  if (switchEl) {
    const lensEl = switchEl.querySelector<HTMLElement>(".liquid-switch__lens");
    const rect = (lensEl ?? switchEl).getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
  }
  return {
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
  };
}

function removeActiveRipple() {
  if (!activeRippleEl) return;
  activeRippleEl.remove();
  activeRippleEl = null;
}

function spawnInkRipple(x: number, y: number, endRadius: number, theme: SiteTheme) {
  removeActiveRipple();
  const diameter = endRadius * 2;
  const ripple = document.createElement("div");
  ripple.setAttribute("aria-hidden", "true");
  ripple.className = `theme-ink-ripple theme-ink-ripple--${theme}`;
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;
  ripple.style.width = `${diameter}px`;
  ripple.style.height = `${diameter}px`;
  document.body.appendChild(ripple);
  activeRippleEl = ripple;

  const anim = ripple.animate(
    [
      { transform: "translate(-50%, -50%) scale(0.015)", opacity: 0.72 },
      { transform: "translate(-50%, -50%) scale(0.55)", opacity: 0.36, offset: 0.55 },
      { transform: "translate(-50%, -50%) scale(1.04)", opacity: 0 },
    ],
    {
      duration: INK_DURATION_MS + 80,
      easing: INK_EASING,
      fill: "forwards",
    },
  );

  const cleanup = () => {
    if (activeRippleEl === ripple) {
      ripple.remove();
      activeRippleEl = null;
    }
  };
  anim.finished.then(cleanup).catch(cleanup);
}

export function applyThemeWithInk(theme: SiteTheme, origin?: ThemeOrigin) {
  if (typeof document === "undefined" || typeof window === "undefined") return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const doc = document as DocumentWithViewTransition;

  if (reduced) {
    applyThemeToDocument(theme, { animate: false });
    return;
  }

  if (typeof doc.startViewTransition !== "function") {
    applyThemeToDocument(theme, { animate: true });
    return;
  }

  const root = document.documentElement;
  const { x, y } = resolveOrigin(origin);
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );

  if (transitionTimer !== null) {
    window.clearTimeout(transitionTimer);
    transitionTimer = null;
  }
  root.classList.remove("theme-flipping");

  // Cleanly cancel any in-flight ink transition before starting the new one.
  if (activeViewTransition?.skipTransition) {
    try {
      activeViewTransition.skipTransition();
    } catch {
      // Ignore if already finished/aborted.
    }
  }
  removeActiveRipple();

  const token = ++inkToken;
  root.style.setProperty("--ink-x", `${x}px`);
  root.style.setProperty("--ink-y", `${y}px`);
  root.style.setProperty("--ink-r", `${endRadius}px`);
  root.classList.add("theme-ink-transition");

  const transition = doc.startViewTransition(() => {
    root.dataset.theme = theme;
  });
  activeViewTransition = transition;

  const startClip = `circle(0px at ${x}px ${y}px)`;
  const endClip = `circle(${endRadius}px at ${x}px ${y}px)`;

  transition.ready
    .then(() => {
      if (token !== inkToken) return;
      root.animate(
        {
          clipPath: [startClip, endClip],
        },
        {
          duration: INK_DURATION_MS,
          easing: INK_EASING,
          pseudoElement: "::view-transition-new(root)",
        },
      );
      spawnInkRipple(x, y, endRadius, theme);
    })
    .catch(() => {
      // Transition aborted or unsupported pseudo-element; dataset.theme is already updated.
    });

  transition.finished
    .catch(() => {
      // Swallow AbortError from rapid re-clicks.
    })
    .finally(() => {
      if (token !== inkToken) return;
      activeViewTransition = null;
      root.classList.remove("theme-ink-transition");
      root.style.removeProperty("--ink-x");
      root.style.removeProperty("--ink-y");
      root.style.removeProperty("--ink-r");
    });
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

export function setTheme(next: SiteTheme, origin?: ThemeOrigin) {
  if (typeof window === "undefined" || !isSiteTheme(next)) return;

  const changed = currentTheme !== next;
  currentTheme = next;
  persistTheme(next);

  if (!changed) return;

  // 1. Notify the switch so its skin flips and GSAP knob travel begins.
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));

  // 2. Spread the new theme across the viewport from the clicked button via
  //    an ink-drop view transition on the very next paint frame.
  cancelPendingFlip();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) {
    applyThemeToDocument(next, { animate: false });
    return;
  }

  inkFrameId = window.requestAnimationFrame(() => {
    inkFrameId = null;
    applyThemeWithInk(next, origin);
  });
}
