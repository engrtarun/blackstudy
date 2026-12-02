import Link from "next/link";
import { GitBranch } from "lucide-react";

const links = [
  { href: "/about", label: "About" },
  { href: "/contribute", label: "Contribute" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/reviews", label: "Reviews" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line px-5 py-10 md:px-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-serif text-xl tracking-tight text-paper">BlackStudy</p>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
            An open catalog for students. Linked material belongs to its original authors and
            institutions.
          </p>
        </div>
        <div className="flex flex-col gap-4 md:items-end">
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
            {links.map((link) => (
              <Link key={link.href} href={link.href} className="label text-muted hover:text-paper">
                {link.label}
              </Link>
            ))}
            <a
              href="https://github.com/engrtarun/blackstudy"
              className="label inline-flex items-center gap-1.5 text-muted hover:text-paper"
            >
              <GitBranch className="size-3.5" aria-hidden />
              GitHub
            </a>
          </nav>
          <p className="label text-muted/50">Built for students, not for sale</p>
        </div>
      </div>
    </footer>
  );
}
