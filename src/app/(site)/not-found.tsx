import Link from "next/link";
import { Home } from "lucide-react";
import { Eyebrow } from "@/components/ui/section";
import { buttonStyles } from "@/components/ui/button";
import { ErrorRobotScene } from "@/components/error-robot-scene";

export default function NotFound() {
  return (
    <div className="flex min-h-[72vh] items-center px-5 py-12 md:px-10 md:py-16">
      <div className="mx-auto grid w-full max-w-5xl items-center gap-8 md:grid-cols-[1.05fr_0.95fr] lg:gap-12">
        <div className="max-w-lg">
          <Eyebrow>404: page missing</Eyebrow>
          <h1 className="mt-5 font-serif text-5xl leading-none tracking-[-0.03em] text-paper md:text-6xl">
            This page is missing.
          </h1>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-muted md:text-base">
            The link may have been removed, may still be pending review, or the address is wrong. Head back home to continue.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/" className={buttonStyles()}>
              <Home className="size-4" aria-hidden />
              Go home
            </Link>
            <Link href="/library" className={buttonStyles({ variant: "outline" })}>
              Library
            </Link>
          </div>
        </div>

        <ErrorRobotScene />
      </div>
    </div>
  );
}
