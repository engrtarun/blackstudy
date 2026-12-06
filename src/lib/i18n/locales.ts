/**
 * Multilingual and script-support metadata helpers.
 *
 * BlackStudy is primarily English academic documentation with real Hindi
 * Course A board coverage (/cbse/class-10/hindi). Following Google Search
 * hreflang guidance, alternate links are emitted ONLY for routes with genuine
 * language variants—never speculative translated URLs that 404.
 */

export type SupportedLocale = "en-IN" | "hi-IN";

export interface HreflangEntry {
  locale: SupportedLocale;
  path: string;
}

const ROUTE_ALTERNATES: Record<string, Record<string, string>> = {
  "/cbse/class-10/hindi": {
    "hi-IN": "/cbse/class-10/hindi",
    "en-IN": "/cbse/class-10/english",
    "x-default": "/cbse/class-10/hindi",
  },
};

/**
 * Returns Next.js `alternates.languages` map only when authentic translated or
 * language-specific counterparts exist, avoiding empty duplicate hreflang graphs.
 */
export function buildHreflangLanguages(
  pathname: string,
  extra?: Partial<Record<SupportedLocale | "x-default", string>>,
): Record<string, string> | undefined {
  const normalized = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const builtIn = ROUTE_ALTERNATES[normalized];
  const merged: Record<string, string> = { ...(builtIn ?? {}) };

  if (extra) {
    for (const [lang, url] of Object.entries(extra)) {
      if (url && url.startsWith("/")) {
        merged[lang] = url;
      }
    }
  }

  return Object.keys(merged).length > 0 ? merged : undefined;
}
