import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Check, X } from "lucide-react";
import { getSubjectsForSelect } from "@/db/queries";
import { getTurnstileSiteKey } from "@/lib/security";
import { ContributionForm } from "@/components/forms/contribution-form";
import { Eyebrow } from "@/components/ui/section";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contribute",
  description:
    "Suggest notes, a question paper, a lecture series, or a reference for any course. No account needed; every suggestion is reviewed before publication.",
  alternates: { canonical: "/contribute" },
};

const accepted = [
  "Official syllabi, university question-paper archives, and open courseware.",
  "Notes published by their author, or with clear permission to share.",
  "Lecture series on an official channel, with the chapters it covers.",
  "Corrections: a better link, the right semester, a missing chapter.",
];

const rejected = [
  "Re-uploaded textbooks or paywalled PDFs. Link to the source instead.",
  "Shortened URLs, affiliate links, or anything that hides its destination.",
  "Personal data: phone numbers, private email threads, roll numbers.",
  "Bulk submissions with no source and no explanation.",
];

export default async function ContributePage() {
  const [subjects, siteKey] = await Promise.all([getSubjectsForSelect(), getTurnstileSiteKey()]);

  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Eyebrow>Open catalog: contribute</Eyebrow>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-[1.05] tracking-[-0.025em] text-paper md:text-6xl">
            Send something worth keeping.
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted md:text-base">
            A public link and two honest sentences are enough. A maintainer checks the source, the
            subject fit, and the copyright position before anything appears in the library.
          </p>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="rounded-lg border border-line bg-forest/40 p-5 md:p-7">
            <h2 className="font-serif text-2xl text-paper">The suggestion form</h2>
            <p className="mt-1 text-sm text-muted">
              No account is created. You will not receive email. The reviewer sees only what you type
              here, plus a salted hash of the request IP for rate limiting.
            </p>
            <div className="mt-6">
              <ContributionForm
                subjects={subjects}
                // Render timestamp is the min-fill-time floor for the anti-bot
                // check; it is per-request on the server, so impurity is the
                // point here.
                // eslint-disable-next-line react-hooks/purity
                startedAt={Date.now()}
                siteKey={siteKey}
              />
            </div>
          </div>

          <aside className="space-y-6">
            <div className="rounded-lg border border-line p-5">
              <h2 className="label text-lime">What we accept</h2>
              <ul className="mt-4 space-y-3">
                {accepted.map((item) => (
                  <li key={item} className="flex gap-2.5 text-sm leading-relaxed text-muted">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-lime" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg border border-line p-5">
              <h2 className="label text-[#e7b37a]">What we cannot take</h2>
              <ul className="mt-4 space-y-3">
                {rejected.map((item) => (
                  <li key={item} className="flex gap-2.5 text-sm leading-relaxed text-muted">
                    <X className="mt-0.5 size-3.5 shrink-0 text-[#e7b37a]" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg border border-line p-5">
              <h2 className="label text-muted/60">Prefer GitHub?</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Issues work the same way. Use the form if you do not have an account.
              </p>
              <Link
                href="https://github.com/engrtarun/blackstudy/issues/new/choose"
                target="_blank"
                rel="noopener noreferrer"
                className="label mt-3 inline-flex items-center gap-1.5 text-lime hover:underline"
              >
                Open an issue
                <ArrowUpRight className="size-3" aria-hidden />
              </Link>
            </div>
            <p className="text-xs leading-relaxed text-muted/60">
              Read the{" "}
              <Link href="/terms" className="underline underline-offset-2 hover:text-paper">
                content policy
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="underline underline-offset-2 hover:text-paper">
                privacy note
              </Link>{" "}
              before sending a link you do not own.
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}
