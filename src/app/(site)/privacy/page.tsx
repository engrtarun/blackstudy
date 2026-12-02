import type { Metadata } from "next";
import Link from "next/link";
import { Eyebrow } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "What BlackStudy stores, why, and how to have it removed. No accounts, no analytics, no raw IP addresses.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-3xl">
          <Eyebrow>Project: privacy</Eyebrow>
          <h1 className="mt-4 font-serif text-4xl tracking-[-0.025em] text-paper md:text-5xl">
            Privacy, in plain language
          </h1>
          <p className="label mt-4 text-muted/60">Last updated 2 December 2026</p>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="prose-editorial mx-auto max-w-3xl">
          <h2>The short version</h2>
          <p>
            There are no reader accounts. We do not run analytics, advertising, or tracking pixels.
            Bookmarks and recently viewed pages stay in your browser. We store the minimum needed to
            publish a review or process a suggestion, plus a salted hash of the request IP so a
            single visitor cannot flood the forms.
          </p>

          <h2>What we store</h2>
          <h3>Reviews</h3>
          <p>
            The display name, optional course, rating, review text, timestamp, and a salted SHA-256
            hash of the IP address used to submit it. Reviews are public. We do not ask for an email
            address and there is no way to log in to edit a review.
          </p>
          <h3>Suggestions</h3>
          <p>
            The resource type, title, description, public URL, subject, your credit name, timestamp,
            and a salted IP hash. Suggestions are hidden from the public until a maintainer approves
            them. If approved, the title, description, link, credit name, and subject become public.
          </p>
          <h3>Admin access</h3>
          <p>
            A single password-protected admin area uses a signed, HttpOnly session cookie scoped to
            <code> /admin</code>. It expires after eight hours. Login attempts are rate-limited by IP
            hash. We do not store the password itself, only the deployment secret that verifies it.
          </p>
          <h3>Rate limiting</h3>
          <p>
            Form submissions, admin logins, and reviews are counted in a temporary table keyed by a
            salted hash of the request IP and a time window. Raw IP addresses are never written to
            the database. Rows older than two days are deleted automatically.
          </p>

          <h2>Cookies and local storage</h2>
          <p>
            The public site sets no cookies. The admin area sets one session cookie. Your browser
            stores bookmarks and recently viewed pages under the keys{" "}
            <code>blackstudy.bookmarks.v1</code> and <code>blackstudy.recent.v1</code>. That data
            never leaves your device, and clearing site data removes it.
          </p>

          <h2>Turnstile</h2>
          <p>
            Public forms use Cloudflare Turnstile to distinguish people from bots. Turnstile may
            process your IP address and browser signals as described in{" "}
            <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer">
              Cloudflare&apos;s privacy policy
            </a>
            . The token is verified server-side and is not stored after the check.
          </p>

          <h2>Retention</h2>
          <ul>
            <li>Approved reviews and suggestions stay until the linked material is removed.</li>
            <li>Hidden reviews and rejected suggestions are purged after 30 days.</li>
            <li>Rate-limit rows are deleted after roughly two days.</li>
            <li>Server logs are kept short and contain no request bodies.</li>
          </ul>

          <h2>Removal</h2>
          <p>
            To remove a review or suggestion you submitted, email{" "}
            <a href="mailto:engr.tarundilwal@gmail.com">engr.tarundilwal@gmail.com</a> with the page
            URL and the display name you used. Because there are no accounts, we cannot verify
            ownership beyond that; we will remove content when the request is credible.
          </p>

          <h2>Children and the DPDP Act</h2>
          <p>
            The library is intended for college students. If you are under 18, use it with the
            knowledge of a parent or guardian, and do not submit personal details about yourself or
            anyone else. We handle data in line with India&apos;s Digital Personal Data Protection
            Act, 2023: minimal collection, a stated purpose, no sale, and deletion on request.
          </p>

          <h2>Contact</h2>
          <p>
            Privacy questions and removal requests go to{" "}
            <a href="mailto:engr.tarundilwal@gmail.com">engr.tarundilwal@gmail.com</a>. Security
            reports should follow the{" "}
            <Link href="/security">security policy</Link> instead of a public issue.
          </p>
        </div>
      </section>
    </>
  );
}
