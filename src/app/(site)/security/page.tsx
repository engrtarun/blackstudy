import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, GitBranch, ShieldCheck } from "lucide-react";
import { Eyebrow } from "@/components/ui/section";
import { buttonStyles } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Security",
  description:
    "How BlackStudy handles security reports, what the launch checklist covers, and what is deliberately out of scope.",
  alternates: { canonical: "/security" },
};

const controls = [
  "No visitor accounts, so there is no account takeover or password database.",
  "Admin access is a signed, HttpOnly session scoped to /admin, with a password compared over digests.",
  "Every public write is validated with Zod on the server, rate-limited in D1, and checked for origin.",
  "No raw HTML, no uploaded files, and links must be http(s).",
  "Security headers, a report-only CSP, and a noindex admin area.",
  "Dependencies audited in CI; CodeQL, dependency review, and OpenSSF Scorecard run on the repository.",
];

export default function SecurityPage() {
  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-3xl">
          <Eyebrow>Project: security</Eyebrow>
          <h1 className="mt-4 font-serif text-4xl tracking-[-0.025em] text-paper md:text-5xl">
            Security, without the theatre
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted md:text-base">
            The project keeps a written threat model and a checklist with evidence requirements. We
            do not claim to be “100% secure”; we say which checks passed and which could not be
            verified.
          </p>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="prose-editorial mx-auto max-w-3xl">
          <h2>Report a vulnerability</h2>
          <p>
            Do not open a public issue. Use the{" "}
            <a
              href="https://github.com/engrtarun/blackstudy/security/advisories/new"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub security advisory
            </a>{" "}
            or email <a href="mailto:engr.tarundilwal@gmail.com">engr.tarundilwal@gmail.com</a>.
            Include reproduction steps and impact. Never include real secrets, other people&apos;s
            data, or destructive proof-of-concepts.
          </p>

          <h2>What is protected</h2>
          <ul>
            {controls.map((control) => (
              <li key={control}>{control}</li>
            ))}
          </ul>

          <h2>What is not covered</h2>
          <p>
            There has been no independent penetration test. The public checklist is a pre-launch
            baseline, not a certification. Cloudflare&apos;s edge, the university archives we link
            to, and the content of third-party PDFs are outside our control. File uploads, payments,
            AI features, and mobile apps are not part of v1; each would need a new threat-model
            section before work starts.
          </p>

          <h2>Read the rules</h2>
          <p>
            The repository contains the <em>security checklist</em>, the <em>threat model</em>, and a
            review file for each security-relevant change. If a change touches authentication, a
            form, the database, dependencies, or deployment, it requires a completed review before
            merge.
          </p>
        </div>

        <div className="mx-auto mt-8 flex max-w-3xl flex-wrap gap-3">
          <Link href="/privacy" className={buttonStyles({ variant: "outline" })}>
            <ShieldCheck className="size-4" aria-hidden />
            Privacy note
          </Link>
          <a
            href="https://github.com/engrtarun/blackstudy/blob/main/SECURITY.md"
            target="_blank"
            rel="noopener noreferrer"
            className={buttonStyles({ variant: "outline" })}
          >
            <GitBranch className="size-4" aria-hidden />
            SECURITY.md
            <ArrowUpRight className="size-3.5" aria-hidden />
          </a>
        </div>
      </section>
    </>
  );
}
