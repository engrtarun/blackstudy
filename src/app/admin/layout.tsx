import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getAdminSession } from "@/lib/security";
import { AdminShell } from "@/components/admin/admin-shell";
import { Wordmark } from "@/components/wordmark";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getAdminSession();

  if (!session) {
    return (
      <div data-theme-lock="dark" className="min-h-dvh bg-[#09090b] text-[#f1f0e8]">
        <header className="border-b border-white/10 bg-[#09090b]/95">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5 md:px-8">
            <Link href="/admin" className="flex items-baseline gap-2">
              <Wordmark className="h-[18px] w-auto text-paper" decorative />
              <span className="sr-only">BlackStudy</span>
              <span className="rounded bg-lime/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-lime">
                1.5
              </span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs text-muted hover:text-paper"
            >
              View site
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-5 py-8 md:px-8 md:py-10">{children}</main>
      </div>
    );
  }

  return <AdminShell>{children}</AdminShell>;
}
