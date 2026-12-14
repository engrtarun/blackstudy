import type { Metadata } from "next";
import Link from "next/link";
import { Eyebrow, SectionHeading } from "@/components/ui/section";
import { JsonLd } from "@/components/seo/json-ld";
import { faqPageJsonLd, jsonLdGraph } from "@/lib/seo/json-ld";

export const metadata: Metadata = {
  title: "Terms and content rules",
  description:
    "What you can send, what we remove, how links are handled, and the licence that applies to the catalog.",
  alternates: { canonical: "/terms" },
};

/**
 * Short answers that used to sit on the home page. They describe the rules
 * above, so they live with them instead of competing with the catalog.
 */
const termsFaqs = [
  {
    question: "Is BlackStudy free to use?",
    answer:
      "Yes. Notes, previous-year papers, video lectures and books are free to read, and reading needs no account. Vedixa AI study tools are the only paid extra, and they are optional.",
  },
  {
    question: "Where does the study material come from?",
    answer:
      "Every item links to an official, open or creator-published source, or to notes written by a contributor. Library pages show the publisher, author and licence when they are known, plus the verification state so you can judge the source yourself.",
  },
  {
    question: "Can I download papers and notes?",
    answer:
      "Only where the source allows it. A download button appears when BlackStudy has a file or text copy, otherwise the page links to the original source. Nothing is uploaded without the rights holder's permission.",
  },
  {
    question: "Do I need an account?",
    answer:
      "No for reading. An account is only needed for bookmarks across devices, reviews, writing articles and posting in discussions.",
  },
  {
    question: "Which courses are covered?",
    answer:
      "BCA, CBSE Class 10 and Class 12, and the university programmes listed on the courses page. Subjects are added as maintainers verify the links, so the catalogue grows over time.",
  },
  {
    question: "How do I contribute or report a broken link?",
    answer:
      "Use the contribute page and send the link with one line about why it helped. No account or upload is needed. A maintainer checks every submission, and broken links can be reported from the same page.",
  },
];

export default function TermsPage() {
  const termsJsonLd = jsonLdGraph([faqPageJsonLd(termsFaqs)]);

  return (
    <>
      <JsonLd data={termsJsonLd} />
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-3xl">
          <Eyebrow>Terms</Eyebrow>
          <h1 className="mt-4 font-serif text-4xl tracking-[-0.02em] text-paper md:text-5xl">
            Terms and content rules
          </h1>
          <p className="mt-4 text-sm text-muted">Last updated 2 December 2026</p>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="prose-editorial mx-auto max-w-3xl">
          <h2>What this site is</h2>
          <p>
            BlackStudy is a free list of links to study material. We do not sell courses,
            host uploaded files, or promise that an entry matches your university&apos;s
            current syllabus. Always check your official syllabus and exam rules first.
          </p>

          <h2>Who owns the material</h2>
          <p>
            Linked notes, papers, books and videos belong to their authors and institutions.
            A listing does not transfer ownership or mean we endorse it. Where a source asks
            for credit or a specific licence, the entry should say so. If a link is wrong,
            tell us and we will fix or remove it.
          </p>

          <h2>What you can send</h2>
          <ul>
            <li>Public material: official syllabi, archives, open courses, author-shared notes.</li>
            <li>A direct https link, without shorteners or affiliate parameters.</li>
            <li>An honest description of what it covers and who made it.</li>
            <li>A display name for credit, or a request to stay anonymous.</li>
          </ul>

          <h2>What you cannot send</h2>
          <ul>
            <li>Re-uploaded copyrighted textbooks, paid files or leaked exam material.</li>
            <li>Personal details: phone numbers, private emails, roll numbers, addresses, photos of people.</li>
            <li>Malware, phishing pages, SEO spam or links that hide where they go.</li>
            <li>Content that harasses, threatens or targets a person or group.</li>
            <li>Bulk automated submissions or attempts to get around the rate limit.</li>
          </ul>

          <h2>How we check</h2>
          <p>
            Suggestions are checked before they go live. Reviews go live at once and are
            checked after. A maintainer may hide, edit for clarity or remove any entry that
            breaks these rules, and may block an IP hash from sending more content. Decisions
            are recorded in the repository where possible. This is not a court and there is
            no formal appeals process.
          </p>

          <h2>Takedown</h2>
          <p>
            If you own material linked here and want it removed, email{" "}
            <a href="mailto:engr.tarundilwal@gmail.com">engr.tarundilwal@gmail.com</a> with
            the URL, proof of ownership and the action you want. Credible requests are handled
            quickly. Bad-faith or repeated requests are ignored. Counter-notices are welcome.
          </p>

          <h2>Licences</h2>
          <p>
            The source code is MIT licensed. Catalog data contributed to the project (titles,
            descriptions, subject mappings) is published under CC BY-SA 4.0. Linked material
            keeps its original licence. The external security reference in the repository is
            not shared publicly.
          </p>

          <h2>No warranty</h2>
          <p>
            The library is provided as is, with no warranty of accuracy, fitness or
            availability. Links break. Notes contain mistakes. Use your judgement, and check
            anything that matters for an exam or an application.
          </p>

          <h2>Changes</h2>
          <p>
            These terms can change as the project grows. Material changes are recorded in the
            repository history and noted on this page. If you keep using the site after a
            change, you accept the updated terms.
          </p>

          <h2>Contact</h2>
          <p>
            Questions about these terms go to{" "}
            <a href="mailto:engr.tarundilwal@gmail.com">engr.tarundilwal@gmail.com</a>. Read
            the <Link href="/privacy">privacy note</Link> for how data is handled.
          </p>
        </div>
      </section>

      <section className="border-t border-line px-5 py-12 md:px-10 md:py-14">
        <div className="mx-auto max-w-3xl">
          <SectionHeading
            eyebrow="FAQ"
            title="Questions students ask"
            description="Short answers about access, sources and downloads."
          />
          <div className="mt-8 divide-y divide-line border-y border-line">
            {termsFaqs.map((item) => (
              <details key={item.question} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left font-serif text-xl leading-snug text-paper marker:hidden">
                  {item.question}
                  <span
                    aria-hidden
                    className="shrink-0 font-mono text-lg text-lime transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-3xl text-base leading-relaxed text-muted">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
