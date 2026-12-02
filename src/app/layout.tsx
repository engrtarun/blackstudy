import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

// Instrument Serif carries the editorial voice: high contrast at display sizes
// on a dark background, where a text serif like Newsreader reads thin.
const displaySerif = Instrument_Serif({
  variable: "--font-display",
  weight: "400",
  subsets: ["latin"],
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
      className={`${geistSans.variable} ${geistMono.variable} ${displaySerif.variable} h-full`}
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
