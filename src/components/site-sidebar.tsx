import Link from "next/link";
import { GitBranch } from "lucide-react";
import { NavLinks } from "@/components/nav-links";
import { catalogNav, communityNav, projectNav, semesterLinks } from "@/lib/nav";

export function SiteSidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-forest/40 lg:flex">
      <div className="border-b border-line px-6 py-6">
        <Link href="/" className="group inline-flex items-baseline gap-2">
          <span className="font-serif text-[1.6rem] leading-none tracking-[-0.02em] text-paper">
            BlackStudy
          </span>
        </Link>
        <p className="label mt-2 text-muted/70">A shared reading room</p>
      </div>

      <nav aria-label="Catalog" className="flex-1 overflow-y-auto px-3 py-6">
        <p className="label mb-2 px-3 text-muted/60">Catalog</p>
        <NavLinks items={catalogNav} />

        <p className="label mb-2 mt-7 px-3 text-muted/60">Community</p>
        <NavLinks items={communityNav} />

        <p className="label mb-2 mt-7 px-3 text-muted/60">Project</p>
        <NavLinks items={projectNav} />
      </nav>

      <div className="border-t border-line px-5 py-5">
        <p className="label mb-3 text-muted/60">Jump to semester</p>
        <div className="grid grid-cols-3 gap-1.5">
          {semesterLinks.map((semester) => (
            <Link
              key={semester}
              href={`/library?semester=${semester}`}
              className="rounded-sm border border-line px-2 py-1.5 text-center font-mono text-[0.6875rem] text-muted transition-colors hover:border-paper/40 hover:text-paper"
            >
              {String(semester).padStart(2, "0")}
            </Link>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between text-muted">
          <a
            href="https://github.com/engrtarun/blackstudy"
            className="label inline-flex items-center gap-1.5 hover:text-paper"
          >
            <GitBranch className="size-3.5" aria-hidden />
            Source
          </a>
          <Link href="/admin" className="label hover:text-paper">
            Admin
          </Link>
        </div>
      </div>
    </aside>
  );
}
