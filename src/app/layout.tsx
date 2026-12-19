import type { Metadata, Viewport } from "next";
import {
  Archivo,
  Geist,
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
  Source_Serif_4,
} from "next/font/google";
import { Suspense } from "react";
import Script from "next/script";
import { Toaster } from "sonner";
import { AgentationDev } from "@/components/agentation-dev";
import { GlobalShortcuts } from "@/components/global-shortcuts";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { TopProgress } from "@/components/top-progress";
import "./globals.css";

// Three families, each with one job. Plex Sans carries body, UI and list
// titles (it shares a skeleton with the mono, so codes sit naturally inside
// sentences). Source Serif 4 carries page titles and quotes only. Plex Mono
// is reserved for real data: paper codes, dates, timers, counts. All three are
// self-hosted by next/font, so the strict CSP font-src keeps working.
const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
  display: "swap",
});

// Archivo serves the footer wordmark and Developer & Docs display type; Geist
// and JetBrains Mono remain scoped to .portal-universe.
const portalDisplay = Archivo({
  variable: "--font-portal-display",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

const portalSans = Geist({
  variable: "--font-portal-sans",
  subsets: ["latin"],
  display: "swap",
});

const portalMono = JetBrains_Mono({
  variable: "--font-portal-mono",
  subsets: ["latin"],
  display: "swap",
});

const tagSans = Plus_Jakarta_Sans({
  variable: "--font-tag-sans",
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

const googleVerification = process.env.GOOGLE_SITE_VERIFICATION?.trim();
const bingVerification = process.env.BING_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "BlackStudy: free notes, papers and videos for every course",
    template: "%s · BlackStudy",
  },
  description:
    "Free notes, previous-year papers, video lectures and books across BCA, CBSE Class 10 & 12, and university programmes. Pick a course, open a subject, start studying. No login.",
  applicationName: "BlackStudy",
  authors: [{ name: "BlackStudy contributors" }],
  keywords: [
    "study notes",
    "question papers",
    "BCA",
    "BBA",
    "B.Com",
    "Class 10 CBSE",
    "Class 12 CBSE",
    "university syllabus",
    "open catalog",
  ],
  openGraph: {
    type: "website",
    siteName: "BlackStudy",
    title: "BlackStudy: free notes, papers and videos for every course",
    description:
      "Notes, previous-year papers, videos and books across college courses and CBSE board classes. Free, no login.",
    locale: "en_IN",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "BlackStudy: free notes, papers and videos for every course",
    description: "Free notes, papers, videos and books across courses. Open to every student.",
  },
  alternates: {
    types: {
      "application/rss+xml": "/feed.xml",
      "application/atom+xml": "/atom.xml",
    },
  },
  ...(googleVerification || bingVerification
    ? {
        verification: {
          ...(googleVerification ? { google: googleVerification } : {}),
          ...(bingVerification ? { other: { "msvalidate.01": bingVerification } } : {}),
        },
      }
    : {}),
};

export const viewport: Viewport = {
  themeColor: "#0B0D0C",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${plexSans.variable} ${plexMono.variable} ${sourceSerif.variable} ${portalDisplay.variable} ${portalSans.variable} ${portalMono.variable} ${tagSans.variable} h-full`}
    >
      <body className="min-h-dvh bg-ink font-sans text-paper antialiased">
        {/* Restore the desktop light preference before the first paint. The
            light tokens only exist above 1024px, so a phone never sees them.
            Keep the key in sync with THEME_STORAGE_KEY in src/lib/theme.ts. */}
        <Script id="blackstudy-theme-init" strategy="beforeInteractive">
          {`(function(){try{var t=localStorage.getItem("blackstudy:pc-theme");if(t!=="light"&&t!=="dark"){t="dark";}document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme="dark";}})();`}
        </Script>
        <ThemeProvider />
        {/* Navigation progress bar. Suspense because it reads useSearchParams;
            `fallback={null}` so it never delays first paint. */}
        <Suspense fallback={null}>
          <TopProgress />
        </Suspense>
        {children}
        <GlobalShortcuts />
        <Toaster
          theme="dark"
          /* Top-center: bottom corners belong to the tab bar on phones. */
          position="top-center"
          toastOptions={{
            style: {
              background: "var(--color-card)",
              border: "1px solid var(--color-line)",
              color: "var(--color-paper)",
            },
          }}
        />
        {process.env.NODE_ENV === "development" && <AgentationDev />}
      </body>
    </html>
  );
}
