import Link from "next/link";
import { Eyebrow } from "@/components/ui/section";
import { buttonStyles } from "@/components/ui/button";

export default function RootNotFound() {
  return (
    <div className="flex min-h-dvh items-center px-5 py-16 md:px-10">
      <div className="mx-auto max-w-2xl">
        <Eyebrow>404</Eyebrow>
        <h1 className="mt-5 font-serif text-5xl leading-none tracking-[-0.03em] text-paper">
          Nothing here.
        </h1>
        <p className="mt-5 text-sm leading-relaxed text-muted">
          That address does not exist. Head back home to continue.
        </p>
        <div className="mt-8 flex gap-3">
          <Link href="/" className={buttonStyles()}>
            Go home
          </Link>
          <Link href="/library" className={buttonStyles({ variant: "outline" })}>
            Library
          </Link>
        </div>
      </div>
    </div>
  );
}
