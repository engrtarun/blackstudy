import type { Metadata } from "next";
import { ShelfView } from "@/components/shelf-view";
import { Eyebrow } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "Your shelf",
  description: "Bookmarks and recently opened material, stored only in this browser.",
  robots: { index: false, follow: false },
};

export default function BookmarksPage() {
  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Eyebrow>Community: your shelf</Eyebrow>
          <h1 className="mt-4 font-serif text-4xl tracking-[-0.025em] text-paper md:text-6xl">
            Your shelf
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted md:text-base">
            Saved in this browser only. There is no account and no server copy, so clearing site data
            clears the shelf.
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
