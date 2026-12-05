import Link from "next/link";
import { GitBranch } from "lucide-react";
import { NavLinks } from "@/components/nav-links";
import { CourseSelect } from "@/components/course-select";
import { catalogNav, communityNav, projectNav } from "@/lib/nav";

export function SiteSidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-forest/40 lg:flex">
      <div className="border-b border-line px-6 py-6">
        <Link href="/" className="group inline-flex items-baseline gap-2">
          <span className="wordmark font-serif text-[1.6rem] leading-none tracking-[-0.02em] text-paper">
            BlackStudy
          </span>
        </Link>
        <p className="mt-2 text-sm text-muted">Free BCA study material</p>
      </div>

      <nav aria-label="Catalog" className="flex-1 overflow-y-auto px-3 py-6">
        <p className="eyebrow mb-2 px-3">Course</p>
        <div className="mb-7 px-1">
          <CourseSelect variant="row" />
        </div>

        <p className="eyebrow mb-2 px-3">Library</p>
        <NavLinks items={catalogNav} />

        <p className="eyebrow mb-2 mt-7 px-3">Community</p>
        <NavLinks items={communityNav} />

        <p className="eyebrow mb-2 mt-7 px-3">Project</p>
        <NavLinks items={projectNav} />
      </nav>

      <div className="border-t border-line px-5 py-5">
        <div className="flex items-center justify-between text-muted">
          <a
            href="https://github.com/engrtarun/blackstudy"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 text-sm hover:text-paper"
          >
            <GitBranch className="size-3.5" aria-hidden />
            Source code
          </a>
          <Link href="/admin" className="inline-flex min-h-10 items-center text-sm hover:text-paper">
            Admin
          </Link>
        </div>
      </div>
    </aside>
  );
}
