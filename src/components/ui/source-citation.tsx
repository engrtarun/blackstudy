import { ArrowUpRight, ShieldCheck } from "lucide-react";

const COPYRIGHT_LABELS: Record<string, string> = {
  open_licence: "Open licence",
  fair_reference: "Fair academic reference",
  official_link_only: "Official source link only",
  permission_granted: "Permission granted",
  unknown: "Verify source terms",
};

const VERIFICATION_LABELS: Record<string, string> = {
  pending: "Unverified",
  link_verified: "Link verified",
  source_verified: "Source verified",
  academically_verified: "Academically verified",
  needs_review: "Needs review",
  broken: "Unavailable",
  archived: "Archived",
};

export interface SourceCitationProps {
  title: string;
  sourcePublisher?: string | null;
  sourceInstitution?: string | null;
  sourceAuthor?: string | null;
  licence?: string | null;
  copyrightStatus?: string | null;
  verificationStatus?: string | null;
  academicSession?: string | null;
  lastVerifiedAt?: string | null;
  sourceUrl?: string | null;
  className?: string;
}

/**
 * Displays verifiable source attribution without inventing unverified publishers.
 * Only recorded provenance fields are rendered; missing items stay omitted or honest.
 */
export function SourceCitation({
  title,
  sourcePublisher,
  sourceInstitution,
  sourceAuthor,
  licence,
  copyrightStatus,
  verificationStatus,
  academicSession,
  lastVerifiedAt,
  sourceUrl,
  className = "",
}: SourceCitationProps) {
  const rows: { label: string; value: string }[] = [
    ...(sourcePublisher ? [{ label: "Publisher", value: sourcePublisher }] : []),
    ...(sourceInstitution ? [{ label: "Institution", value: sourceInstitution }] : []),
    ...(sourceAuthor ? [{ label: "Author / Faculty", value: sourceAuthor }] : []),
    ...(academicSession ? [{ label: "Academic session", value: academicSession }] : []),
    ...(licence ? [{ label: "Licence", value: licence }] : []),
    ...(copyrightStatus && COPYRIGHT_LABELS[copyrightStatus]
      ? [{ label: "Usage status", value: COPYRIGHT_LABELS[copyrightStatus] }]
      : []),
    ...(verificationStatus
      ? [
          {
            label: "Verification",
            value: VERIFICATION_LABELS[verificationStatus] ?? verificationStatus,
          },
        ]
      : []),
    ...(lastVerifiedAt
      ? [{ label: "Last verified", value: lastVerifiedAt.slice(0, 10) }]
      : []),
  ];

  return (
    <aside
      aria-label={`Source citation for ${title}`}
      className={`rounded-lg border border-line bg-forest/35 p-4 text-sm ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <div className="flex items-center gap-2 text-paper">
          <ShieldCheck className="size-4 text-lime" aria-hidden="true" />
          <span className="font-medium">Source &amp; citation</span>
        </div>
        {sourceUrl ? (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex items-center gap-1 text-xs font-medium text-lime hover:underline"
          >
            Original source
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
        ) : null}
      </div>

      {rows.length > 0 ? (
        <dl className="mt-3 grid gap-2 sm:grid-cols-2">
          {rows.map((row) => (
            <div key={row.label}>
              <dt className="label text-muted/75">{row.label}</dt>
              <dd className="mt-0.5 text-paper/90">{row.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-3 text-xs leading-relaxed text-muted">
          No external publisher recorded yet. Verify against your official university circular
          or board notice before citing in formal submissions.
        </p>
      )}
    </aside>
  );
}
