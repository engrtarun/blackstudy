import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Check, X } from "lucide-react";
import { getSubjectsForSelect } from "@/db/queries";
import { getTurnstileSiteKey } from "@/lib/security";
import { ContributionForm } from "@/components/forms/contribution-form";
import { Eyebrow } from "@/components/ui/section";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Share a link",
  description:
    "Share a link to notes, a question paper, a lecture or a book. No account needed. A maintainer checks every suggestion first.",
  alternates: { canonical: "/contribute" },
};

const accepted = [
  "Official syllabi, university paper archives and open courses.",
  "Notes shared by their author, or with clear permission.",
  "Lecture series on an official channel, with the chapters listed.",
  "Corrections: a better link, the right semester, a missing chapter.",
];

const rejected = [
  "Re-uploaded textbooks or paid PDFs. Link the original instead.",
  "Short links, affiliate links or anything that hides where it goes.",
  "Personal details: phone numbers, private emails, roll numbers.",
  "Bulk links with no source and no reason.",
];

export default async function ContributePage() {
  const [subjects, siteKey] = await Promise.all([getSubjectsForSelect(), getTurnstileSiteKey()]);

  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Eyebrow>Share a link</Eyebrow>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-[1.05] tracking-[-0.02em] text-paper md:text-6xl">
            Share a link that helped you.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Paste the public link and one line about why it helped. A maintainer checks
            the source, the subject and the copyright before it goes live.
          </p>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="rounded-lg border border-line bg-forest/40 p-5 md:p-7">
            <h2 className="font-serif text-2xl text-paper">Share a link</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              No account is made. We will not email you. The reviewer sees what you type
              here, plus a scrambled IP hash to stop spam.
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
              <h2 className="eyebrow text-lime">What we take</h2>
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
              <h2 className="eyebrow text-[#e7b37a]">What we cannot take</h2>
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
              <h2 className="eyebrow">Prefer GitHub?</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                You can also open an issue. Use the form if you do not have a GitHub account.
              </p>
              <Link
                href="https://github.com/engrtarun/blackstudy/issues/new/choose"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-lime hover:underline"
              >
                Open an issue
                <ArrowUpRight className="size-3" aria-hidden />
              </Link>
            </div>
            <p className="text-sm leading-relaxed text-muted">
              Sending a link you do not own? Read the{" "}
              <Link href="/terms" className="underline underline-offset-2 hover:text-paper">
                content policy
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="underline underline-offset-2 hover:text-paper">
                privacy note
              </Link>{" "}
              first.
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}
