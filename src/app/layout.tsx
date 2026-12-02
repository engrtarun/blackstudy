import type { Metadata, Viewport } from "next";
import { Mona_Sans, Source_Serif_4, IBM_Plex_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

// Fonts taken from the Dribbble design reference: Mona Sans carries the UI,
// Source Serif 4 carries the editorial headings (incl. italic), IBM Plex Mono
// carries the labels/microcopy. Served self-hosted by next/font, so the site's
// strict CSP font-src keeps working without cross-origin font requests.
const monaSans = Mona_Sans({
  variable: "--font-mona",
  subsets: ["latin"],
  weight: ["200", "300", "400", "500", "600", "700", "800", "900"],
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
  weight: ["400", "600"],
  style: ["normal", "italic"],
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "BlackStudy — a shared study library",
    template: "%s · BlackStudy",
  },
  description:
    "Notes, previous-year papers, videos, and reference material for BCA and other programmes. Open, searchable, and free of accounts.",
  applicationName: "BlackStudy",
  authors: [{ name: "BlackStudy contributors" }],
  keywords: ["study notes", "question papers", "BCA", "college", "open catalog"],
  openGraph: {
    type: "website",
    siteName: "BlackStudy",
    title: "BlackStudy — a shared study library",
    description:
      "Notes, previous-year papers, videos, and reference material. Open, searchable, and free of accounts.",
    locale: "en_IN",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "BlackStudy — a shared study library",
    description: "Notes, papers, videos, and references for students who share.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#0B0D0C",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${monaSans.variable} ${plexMono.variable} ${sourceSerif.variable} h-full`}
    >
      <body className="min-h-dvh bg-ink font-sans text-paper antialiased">
        {children}
        <Toaster
          theme="dark"
          position="bottom-right"
          toastOptions={{
            style: {
              background: "#171E1A",
              border: "1px solid #28312B",
              color: "#F1F2EA",
            },
          }}
        />
      </body>
    </html>
  );
}
