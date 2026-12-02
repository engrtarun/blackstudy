import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, GitBranch, ShieldCheck } from "lucide-react";
import { Eyebrow } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "About",
  description:
    "Why BlackStudy exists, how the catalog is maintained, and what the project deliberately leaves out.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Eyebrow>Project</Eyebrow>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-[1.05] tracking-[-0.025em] text-paper md:text-6xl">
            A small library, kept honestly.
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted md:text-base">
            BlackStudy is an index of study material for students who share what works. It is not a
            college portal, a file host, or a startup.
          </p>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="prose-editorial max-w-2xl">
            <h2>Why this exists</h2>
            <p>
              Most study material is already online. It is scattered across university archives,
              WhatsApp groups, YouTube channels, and links that die every semester. The problem is
              rarely scarcity; it is finding the one PDF that matches your syllabus and knowing
              whether it is any good.
            </p>
            <p>
              BlackStudy is a curated index. Every entry names its subject, semester, chapter, and
              contributor. Links go to the original source. Where the original is a university
              archive that changes its URLs, the entry says so instead of pretending to host a copy.
            </p>

            <h2>How it is maintained</h2>
            <p>
              Contributions are suggestions, not publications. They wait in a private queue until a
              maintainer checks that the link works, that the source is identifiable, that the
              material matches the subject, and that sharing it is defensible. Approved entries are
              published with the contributor&apos;s display name.
            </p>
            <p>
              Reviews work the other way around. They publish immediately with a display name,
              because waiting for moderation would kill the useful, casual feedback. Spam, abuse,
              personal data, and links are hidden after the fact, and hidden reviews are purged after
              30 days.
            </p>

            <h2>What we deliberately do not do</h2>
            <ul>
              <li>No visitor accounts, passwords, or profiles.</li>
              <li>No file uploads. Links only, so there is no malware-hosting surface.</li>
              <li>No advertising, affiliate links, or analytics trackers.</li>
              <li>No AI features and no model calls with your text.</li>
              <li>No claim that any of this is a substitute for your college&apos;s own material.</li>
            </ul>

            <h2>The stack, briefly</h2>
            <p>
              Next.js on Cloudflare Workers, D1 for data, Drizzle for queries, and Tailwind for the
              interface. The repository is open source under the MIT license. The security rules the
              project is tested against are public in the repository, including the checks that are
              still manual.
            </p>

            <h2>Who runs it</h2>
            <p>
              The project is maintained by Tarun Panchal and contributors. It started as a shared
              folder for a BCA cohort and grew into a catalog that anyone can suggest material for.
              The catalog currently uses demonstration entries; real course data is added through the
              review queue.
            </p>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
            <div className="rounded-lg border border-line bg-forest/40 p-5">
              <p className="label text-muted/60">At a glance</p>
              <dl className="mt-4 space-y-4 text-sm">
                <div>
                  <dt className="label text-muted/50">License</dt>
                  <dd className="mt-1 text-paper">MIT for code · CC BY-SA 4.0 for metadata</dd>
                </div>
                <div>
                  <dt className="label text-muted/50">Hosting</dt>
                  <dd className="mt-1 text-paper">Cloudflare Workers + D1</dd>
                </div>
                <div>
                  <dt className="label text-muted/50">Accounts</dt>
                  <dd className="mt-1 text-paper">None for readers</dd>
                </div>
                <div>
                  <dt className="label text-muted/50">Contact</dt>
                  <dd className="mt-1">
                    <a
                      href="mailto:engr.tarundilwal@gmail.com"
                      className="text-lime underline underline-offset-2"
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
              className="flex items-center justify-between rounded-lg border border-line p-4 text-sm text-muted transition-colors hover:border-paper/40 hover:text-paper"
            >
              <span className="inline-flex items-center gap-2">
                <GitBranch className="size-4" aria-hidden />
                Source and issues
              </span>
              <ArrowUpRight className="size-3.5" aria-hidden />
            </a>
            <Link
              href="/security"
              className="flex items-center justify-between rounded-lg border border-line p-4 text-sm text-muted transition-colors hover:border-paper/40 hover:text-paper"
            >
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="size-4" aria-hidden />
                Security policy
              </span>
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </aside>
        </div>
      </section>
    </>
  );
}
