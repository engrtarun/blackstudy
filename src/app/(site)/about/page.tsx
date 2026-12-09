import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, GitBranch, ShieldCheck } from "lucide-react";
import { Eyebrow } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "About",
  description:
    "Why this site exists, how links are checked, and what the project does not do.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Eyebrow>About</Eyebrow>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-[1.05] tracking-[-0.02em] text-paper md:text-6xl">
            A study library, run by students.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            BlackStudy is a free list of study links for BCA students. It is not a college
            portal, a file host or a company.
          </p>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="prose-editorial max-w-2xl">
            <h2>Why this site exists</h2>
            <p>
              Most study material is already online. It is spread across university sites,
              WhatsApp groups, YouTube and links that break every semester. The hard part is
              not finding notes. It is finding the one PDF that matches your syllabus, and
              knowing if it is any good.
            </p>
            <p>
              BlackStudy is a checked list of links. Every entry shows its subject, semester,
              chapter and contributor. Links open the original source. If the source is a
              university archive that changes its web address, the entry says so.
            </p>

            <h2>How links are checked</h2>
            <p>
              A suggestion is not published right away. A maintainer checks four things: the
              link works, the source is clear, the material matches the subject, and sharing
              it is allowed. Then it goes live with the contributor&apos;s name.
            </p>
            <p>
              Reviews work the other way round. They go live at once with a display name,
              because waiting would kill honest feedback. Spam, abuse, personal details and
              links are hidden later. Hidden reviews are deleted after 30 days.
            </p>

            <h2>What we do not do</h2>
            <ul>
              <li>No accounts, passwords or profiles.</li>
              <li>No file uploads. Links only, so we never host a virus.</li>
              <li>No ads, affiliate links or trackers.</li>
              <li>No AI features. Your text is never sent to a model.</li>
              <li>We do not claim this replaces your college material.</li>
            </ul>

            <h2>How it is built</h2>
            <p>
              Next.js on Cloudflare Workers, D1 for data, Drizzle for queries, and Tailwind
              for the interface. The code is open source under the MIT licence. The security
              checks are public, including the ones still done by hand.
            </p>

            <h2>Who runs this</h2>
            <p>
              Tarun Dilwal (TarunDilwal) founded BlackStudy and maintains it with other
              contributors. It began as a shared folder for one BCA batch. Now anyone can
              suggest a link. Some entries are demo data; real course material comes in through
              the review queue.
            </p>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
            <div className="rounded-lg border border-line bg-forest/40 p-5">
              <p className="eyebrow">Quick facts</p>
              <dl className="mt-4 space-y-4 text-sm">
                <div>
                  <dt className="text-xs font-medium text-muted">Licence</dt>
                  <dd className="mt-1 text-paper">MIT for code, CC BY-SA 4.0 for catalog data</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Hosted on</dt>
                  <dd className="mt-1 text-paper">Cloudflare Workers + D1</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Login</dt>
                  <dd className="mt-1 text-paper">Not needed</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Contact</dt>
                  <dd className="mt-1">
                    <a
                      href="mailto:engr.tarundilwal@gmail.com"
                      className="break-all text-lime underline underline-offset-2"
                    >
                      engr.tarundilwal@gmail.com
                    </a>
                  </dd>
                </div>
              </dl>
            </div>
            <a
              href="https://github.com/engrtarun/blackstudy"
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 items-center justify-between rounded-lg border border-line p-4 text-sm text-muted transition-colors hover:border-paper/40 hover:text-paper"
            >
              <span className="inline-flex items-center gap-2">
                <GitBranch className="size-4" aria-hidden />
                Code and issues
              </span>
              <ArrowUpRight className="size-3.5" aria-hidden />
            </a>
            <Link
              href="/security"
              className="flex min-h-11 items-center justify-between rounded-lg border border-line p-4 text-sm text-muted transition-colors hover:border-paper/40 hover:text-paper"
            >
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="size-4" aria-hidden />
                Security
              </span>
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </aside>
        </div>
      </section>
    </>
  );
}
