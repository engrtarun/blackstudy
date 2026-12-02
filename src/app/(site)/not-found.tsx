import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Eyebrow } from "@/components/ui/section";
import { buttonStyles } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] items-center px-5 py-16 md:px-10">
      <div className="mx-auto max-w-2xl">
        <Eyebrow>404: not in the catalog</Eyebrow>
        <h1 className="mt-5 font-serif text-5xl leading-none tracking-[-0.03em] text-paper md:text-7xl">
          This page is missing.
        </h1>
        <p className="mt-5 max-w-md text-sm leading-relaxed text-muted md:text-base">
          The link may have been removed, the entry may still be pending review, or the address is
          wrong. The library is a better place to start.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/library" className={buttonStyles()}>
            <ArrowLeft className="size-4" aria-hidden />
            Browse the library
          </Link>
          <Link href="/" className={buttonStyles({ variant: "outline" })}>
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
