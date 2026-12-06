import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { RiseCellGroup, RiseCellLink } from "@/components/ui/rise-cell";

const links: { href: string; label: string; external?: boolean }[] = [
  { href: "/about", label: "About" },
  { href: "/articles", label: "Articles" },
  { href: "/developer", label: "Developer" },
  { href: "/docs", label: "Docs" },
  { href: "https://duck.ai", label: "Vedixa AI", external: true },
  { href: "/contribute", label: "Share a link" },
  { href: "/reviews", label: "Reviews" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

const socials = [
  {
    href: "https://instagram.com/engrtarundilwal",
    label: "Instagram",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    href: "https://x.com/engrtarundilwal",
    label: "X",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M17.53 3H20.5l-6.49 7.42L21.5 21h-5.9l-4.62-6.04L5.7 21H2.73l6.94-7.94L2.5 3h6.05l4.18 5.52L17.53 3Zm-1.04 16.2h1.64L7.6 4.72H5.84L16.49 19.2Z" />
      </svg>
    ),
  },
  {
    href: "https://linkedin.com/in/engrtarundilwal",
    label: "LinkedIn",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M4.98 3.5A2.5 2.5 0 1 1 5 8.48a2.5 2.5 0 0 1-.02-4.98ZM3 9.75h4v11H3v-11Zm6.5 0h3.84v1.5h.05c.53-.95 1.83-1.96 3.77-1.96 4.03 0 4.78 2.5 4.78 5.75v5.71h-4v-5.07c0-1.21-.02-2.77-1.75-2.77-1.75 0-2.02 1.32-2.02 2.68v5.16h-4v-11Z" />
      </svg>
    ),
  },
  {
    href: "https://github.com/engrtarun",
    label: "GitHub",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M12 2C6.48 2 2 6.58 2 12.23c0 4.51 2.87 8.34 6.84 9.69.5.1.68-.22.68-.49 0-.24-.01-.88-.01-1.72-2.78.62-3.37-1.37-3.37-1.37-.45-1.19-1.11-1.5-1.11-1.5-.91-.64.07-.62.07-.62 1 .07 1.53 1.06 1.53 1.06.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05A9.4 9.4 0 0 1 12 6.93c.85 0 1.71.12 2.51.34 1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.93-2.34 4.79-4.57 5.05.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.6.69.49A10.24 10.24 0 0 0 22 12.23C22 6.58 17.52 2 12 2Z" />
      </svg>
    ),
  },
  {
    href: "https://www.reddit.com/user/EngrTarunDilwal/",
    label: "Reddit",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286A.72.72 0 0 0 1.5 24h10.5c6.627 0 12-5.373 12-12S18.627 0 12 0Zm6.19 13.03c.03.15.04.3.04.45 0 2.3-2.68 4.17-5.98 4.17s-5.98-1.87-5.98-4.17c0-.15.01-.3.04-.45a1.31 1.31 0 0 1-.53-1.06 1.33 1.33 0 0 1 2.27-.93c1.03-.73 2.42-1.2 3.95-1.26l.84-3.96a.35.35 0 0 1 .42-.27l2.76.59a.93.93 0 0 1 1.72.3.93.93 0 0 1-.93.93.93.93 0 0 1-.9-.68l-2.44-.52-.73 3.45c1.5.07 2.85.54 3.86 1.26a1.33 1.33 0 0 1 2.27.93c0 .43-.2.8-.51 1.06Zm-8.68.89a1.03 1.03 0 1 1 0-2.06 1.03 1.03 0 0 1 0 2.06Zm5.43 0a1.03 1.03 0 1 1 0-2.06 1.03 1.03 0 0 1 0 2.06Zm-.5 1.5c-.6.6-1.5.9-2.44.9s-1.84-.3-2.44-.9a.32.32 0 0 0-.45.45c.74.74 1.8 1.1 2.89 1.1s2.15-.36 2.89-1.1a.32.32 0 0 0-.45-.45Z" />
      </svg>
    ),
  },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-line px-5 pt-12 pb-0 md:px-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-7 text-center">
        <Link
          href="/"
          className="wordmark font-serif text-3xl tracking-tight text-paper transition-opacity hover:opacity-70"
        >
          BlackStudy
        </Link>

        <nav
          aria-label="Footer"
          className="mx-auto grid w-full max-w-[300px] grid-cols-2 gap-x-6 gap-y-0.5 text-center sm:flex sm:w-auto sm:max-w-none sm:flex-wrap sm:justify-center sm:gap-x-6 sm:gap-y-1"
        >
          {links.map((link, idx) => {
            const isOddLast = idx === links.length - 1 && links.length % 2 === 1;
            const itemClass = `inline-flex min-h-10 items-center justify-center gap-1 px-1 text-sm text-muted transition-colors hover:text-paper ${
              isOddLast ? "col-span-2 sm:col-span-1" : ""
            }`;
            if (link.external) {
              return (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={itemClass}
                >
                  <span>{link.label}</span>
                  <ArrowUpRight className="size-3.5 text-muted/80" aria-hidden />
                </a>
              );
            }
            return (
              <Link key={link.href} href={link.href} className={itemClass}>
                {link.label}
              </Link>
            );
          })}
        </nav>

        <RiseCellGroup>
          {socials.map((social) => (
            <RiseCellLink
              key={social.href}
              href={social.href}
              label={social.label}
              target="_blank"
              rel="noopener noreferrer"
            >
              {social.icon}
            </RiseCellLink>
          ))}
        </RiseCellGroup>
      </div>

      {/* Plexo-inspired full-width bottom edge wordmark */}
      <div
        aria-hidden="true"
        className="giant-wordmark mx-auto mt-7 w-[calc(100%-16px)] max-w-[1200px] select-none text-center font-sans font-extrabold uppercase tracking-[-0.04em]"
        style={{
          clipPath: "inset(0px 0px 0.126em)",
          marginBottom: "-0.126em",
          fontSize: "clamp(42px, 12.6vw, 198px)",
          lineHeight: 0.92,
        }}
      >
        BLACKSTUDY
      </div>
    </footer>
  );
}
