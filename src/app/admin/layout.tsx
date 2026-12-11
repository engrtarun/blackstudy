import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, LogOut } from "lucide-react";
import { getAdminSession } from "@/lib/security";
import { AdminNav } from "@/components/admin/admin-nav";
import { Wordmark } from "@/components/wordmark";
import { logoutAdmin } from "@/lib/actions/admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getAdminSession();

  return (
    <div className="min-h-dvh bg-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-ink/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3 md:px-8">
          <Link href="/admin" className="flex shrink-0 items-baseline gap-2">
            <Wordmark className="h-5 w-auto text-paper" decorative />
            <span className="sr-only">BlackStudy</span>
            <span className="label text-lime">Admin</span>
            <span className="label text-muted">v1.1</span>
          </Link>

          {session ? (
            <div className="order-3 -mb-2 w-full overflow-x-auto lg:order-none lg:mb-0 lg:w-auto">
              <AdminNav />
            </div>
          ) : null}

          <div className="ml-auto flex shrink-0 items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs text-muted hover:text-paper"
            >
              View site
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
            {session ? (
              <form action={logoutAdmin}>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-[#e7b37a]"
                >
                  <LogOut className="size-3.5" aria-hidden />
                  Log out
                </button>
              </form>
            ) : null}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8 md:px-8 md:py-10">{children}</main>
    </div>
  );
}
