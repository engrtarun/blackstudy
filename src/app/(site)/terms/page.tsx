import type { Metadata } from "next";
import Link from "next/link";
import { Eyebrow } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "Terms and content policy",
  description:
    "Acceptable use, link ownership, moderation, takedown, and the licence that applies to the catalog.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-3xl">
          <Eyebrow>Project: terms</Eyebrow>
          <h1 className="mt-4 font-serif text-4xl tracking-[-0.025em] text-paper md:text-5xl">
            Terms and content policy
          </h1>
          <p className="label mt-4 text-muted/60">Last updated 2 December 2026</p>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="prose-editorial mx-auto max-w-3xl">
          <h2>What this site is</h2>
          <p>
            BlackStudy is a free index of links to study material. We do not sell courses, host
            uploaded files, or guarantee that any entry matches your university&apos;s current
            syllabus. Always check your official syllabus and examination rules first.
          </p>

          <h2>Link ownership</h2>
          <p>
            Linked notes, papers, books, and videos remain the property of their authors and
            institutions. A listing does not transfer ownership or imply endorsement. Where a source
            asks for attribution or a specific licence, the entry should say so. If a link is wrong,
            tell us and we will correct or remove it.
          </p>

          <h2>What may be submitted</h2>
          <ul>
            <li>Publicly accessible material: official syllabi, archives, open courseware, author-published notes.</li>
            <li>A direct http(s) link, without URL shorteners or affiliate parameters.</li>
            <li>An honest description of what the material covers and who made it.</li>
            <li>A display name for credit, or a request to stay anonymous.</li>
          </ul>

          <h2>What may not be submitted</h2>
          <ul>
            <li>Re-uploaded copyrighted textbooks, paywalled files, or leaked examination material.</li>
            <li>Personal data: phone numbers, private email threads, roll numbers, addresses, photographs of people.</li>
            <li>Malware, phishing pages, SEO spam, or links that hide their destination.</li>
            <li>Content that harasses, threatens, or targets a person or group.</li>
            <li>Bulk automated submissions or attempts to bypass the rate limit.</li>
          </ul>

          <h2>Moderation</h2>
          <p>
            Suggestions are reviewed before publication. Reviews publish immediately and are
            moderated afterwards. A maintainer may hide, edit for clarity, or remove any entry that
            breaks these rules, and may block an IP hash from submitting further content. Decisions
            are recorded in the repository where possible; moderation is not a court and does not
            come with a formal appeals process.
          </p>

          <h2>Takedown</h2>
          <p>
            If you own material linked here and want it removed, email{" "}
            <a href="mailto:engr.tarundilwal@gmail.com">engr.tarundilwal@gmail.com</a> with the URL,
            proof of ownership, and the action you want. Credible requests are handled promptly.
            Bad-faith or repeated requests are ignored. Counter-notices are welcome.
          </p>

          <h2>Licences</h2>
          <p>
            The source code is MIT licensed. Catalog metadata contributed to the project — titles,
            descriptions, subject mappings — is published under CC BY-SA 4.0. Linked material keeps
            its original licence. The external security reference in the repository is not
            redistributed publicly.
          </p>

          <h2>No warranty</h2>
          <p>
            The catalog is provided as-is, without warranty of accuracy, fitness, or availability.
            Links break. Notes contain mistakes. Use your judgement, and verify anything that matters
            for an exam or an application.
          </p>

          <h2>Changes</h2>
          <p>
            These terms can change as the project grows. Material changes are recorded in the
            repository history and noted on this page. Continuing to use the site after a change
            means you accept the updated terms.
          </p>

          <h2>Contact</h2>
          <p>
            Questions about these terms go to{" "}
            <a href="mailto:engr.tarundilwal@gmail.com">engr.tarundilwal@gmail.com</a>. Read the{" "}
            <Link href="/privacy">privacy note</Link> for how data is handled.
          </p>
        </div>
      </section>
    </>
  );
}
