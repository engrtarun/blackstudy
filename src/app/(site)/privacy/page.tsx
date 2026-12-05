import type { Metadata } from "next";
import Link from "next/link";
import { Eyebrow } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "What BlackStudy stores, why, and how to get it removed. No accounts, no analytics, no raw IP addresses.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-3xl">
          <Eyebrow>Privacy</Eyebrow>
          <h1 className="mt-4 font-serif text-4xl tracking-[-0.02em] text-paper md:text-5xl">
            Privacy, in simple words
          </h1>
          <p className="mt-4 text-sm text-muted">Last updated 2 December 2026</p>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="prose-editorial mx-auto max-w-3xl">
          <h2>The short version</h2>
          <p>
            No reader accounts. No analytics, ads or tracking pixels. Your saved links and
            reading history stay in your browser. We store only what is needed to post a
            review or handle a suggestion, plus a scrambled IP hash so one person cannot
            flood the forms.
          </p>

          <h2>What we store</h2>
          <h3>Reviews</h3>
          <p>
            Your display name, course (if you add it), rating, review text, time, and a
            scrambled SHA-256 hash of the IP address you used. Reviews are public. We do not
            ask for email, and there is no login to edit a review.
          </p>
          <h3>Suggestions</h3>
          <p>
            The type, title, description, public URL, subject, your credit name, time, and a
            scrambled IP hash. Suggestions stay hidden until a maintainer approves them. If
            approved, the title, description, link, credit name and subject become public.
          </p>
          <h3>Admin access</h3>
          <p>
            One password-protected admin area uses a signed, HttpOnly session cookie scoped
            to <code>/admin</code>. It expires after eight hours. Login attempts are
            rate-limited by IP hash. We do not store the password itself, only the
            deployment secret that verifies it.
          </p>
          <h3>Rate limiting</h3>
          <p>
            Form submissions, admin logins and reviews are counted in a temporary table
            keyed by a scrambled IP hash and a time window. Raw IP addresses are never
            written to the database. Rows older than two days are deleted automatically.
          </p>

          <h2>Cookies and browser storage</h2>
          <p>
            The public site sets no cookies. The admin area sets one session cookie. Your
            browser stores saved links and recently viewed pages under the keys{" "}
            <code>blackstudy.bookmarks.v1</code> and <code>blackstudy.recent.v1</code>. That
            data never leaves your device, and clearing site data removes it.
          </p>

          <h2>Turnstile</h2>
          <p>
            Public forms use Cloudflare Turnstile to tell people from bots. Turnstile may
            process your IP address and browser signals as described in{" "}
            <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer">
              Cloudflare&apos;s privacy policy
            </a>
            . The token is checked on the server and is not stored after the check.
          </p>

          <h2>How long we keep it</h2>
          <ul>
            <li>Approved reviews and suggestions stay until the linked material is removed.</li>
            <li>Hidden reviews and rejected suggestions are deleted after 30 days.</li>
            <li>Rate-limit rows are deleted after about two days.</li>
            <li>Server logs are short and contain no request bodies.</li>
          </ul>

          <h2>Removing your content</h2>
          <p>
            To remove a review or suggestion you sent, email{" "}
            <a href="mailto:engr.tarundilwal@gmail.com">engr.tarundilwal@gmail.com</a> with
            the page URL and the display name you used. Because there are no accounts, we
            cannot verify ownership beyond that. We will remove content when the request is
            credible.
          </p>

          <h2>Age and the DPDP Act</h2>
          <p>
            The library is meant for college students. If you are under 18, use it with a
            parent or guardian, and do not send personal details about yourself or anyone
            else. We handle data in line with India&apos;s Digital Personal Data Protection
            Act, 2023: collect little, state the purpose, never sell, and delete on request.
          </p>

          <h2>Contact</h2>
          <p>
            Privacy questions and removal requests go to{" "}
            <a href="mailto:engr.tarundilwal@gmail.com">engr.tarundilwal@gmail.com</a>.
            Security reports should follow the{" "}
            <Link href="/security">security policy</Link> instead of a public issue.
          </p>
        </div>
      </section>
    </>
  );
}
