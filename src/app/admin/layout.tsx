import type { Metadata } from "next";
import Link from "next/link";
import { getAdminSession } from "@/lib/security";
import { AdminNav } from "@/components/admin/admin-nav";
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
      <header className="border-b border-line bg-forest/40">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3 md:px-8">
          <Link href="/admin" className="flex items-baseline gap-2">
            <span className="font-serif text-xl tracking-tight text-paper">BlackStudy</span>
            <span className="label text-lime">Admin</span>
          </Link>
          {session ? <AdminNav /> : null}
          <div className="ml-auto flex items-center gap-4">
            <Link href="/" className="label text-muted hover:text-paper">
              Back to site
            </Link>
            {session ? (
              <form action={logoutAdmin}>
                <button type="submit" className="label text-muted hover:text-[#e7b37a]">
                  Log out
                </button>
              </form>
            ) : null}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-8 md:px-8 md:py-12">{children}</main>
    </div>
  );
}
