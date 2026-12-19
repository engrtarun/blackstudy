import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ShelfView } from "@/components/shelf-view";
import { Eyebrow } from "@/components/ui/section";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Saved",
  description: "Bookmarks and saved posts stored in this browser.",
  robots: { index: false, follow: false },
};

export default async function BookmarksPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect(`/u/${encodeURIComponent(user.username)}?tab=saves`);
  }

  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Eyebrow>Saved</Eyebrow>
          <h1 className="mt-4 font-serif text-4xl tracking-[-0.025em] text-paper md:text-6xl">
            Your shelf
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted md:text-base">
            Saved in this browser only. Sign in to manage saved collections directly from your
            profile.
          </p>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-4xl">
          <ShelfView />
        </div>
      </section>
    </>
  );
}
