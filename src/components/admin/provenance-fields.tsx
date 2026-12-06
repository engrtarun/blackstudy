import type { Resource } from "@/db/schema";

const VERIFICATION_STATUSES = [
  { value: "pending", label: "Pending — nothing checked yet" },
  { value: "link_verified", label: "Link verified — the URL resolves" },
  { value: "source_verified", label: "Source verified — publisher/author confirmed" },
  { value: "academically_verified", label: "Academically verified — right paper, year and syllabus" },
  { value: "needs_review", label: "Needs review — something looks wrong" },
  { value: "broken", label: "Broken — the file or page is gone" },
  { value: "archived", label: "Archived — kept for history, hidden from search" },
] as const;

const LINK_STATUSES = [
  { value: "unknown", label: "Not checked" },
  { value: "working", label: "Working" },
  { value: "redirected", label: "Redirected" },
  { value: "unavailable", label: "Unavailable" },
] as const;

const COPYRIGHT_STATUSES = [
  { value: "unknown", label: "Unknown — verify terms before quoting" },
  { value: "open_licence", label: "Open licence (CC / Public domain / Open book)" },
  { value: "fair_reference", label: "Fair academic reference & citation" },
  { value: "official_link_only", label: "Official university / board link only" },
  { value: "permission_granted", label: "Explicit permission recorded" },
] as const;

/**
 * Provenance fields shared by the create and edit resource screens. A working
 * link is not the same as a checked source, so verification and link status are
 * separate inputs and both are shown to the admin rather than inferred.
 */
export function ProvenanceFields({ resource }: { resource?: Resource }) {
  return (
    <fieldset className="space-y-5 border-t border-line pt-5">
      <legend className="label px-0 text-muted">Source and verification</legend>
      <p className="max-w-2xl text-sm leading-relaxed text-muted">
        Leave a field empty when the fact is not known. An empty publisher is honest;
        a guessed one is not. Verification status is about the document, link status is
        only about the URL.
      </p>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="resource-publisher" className="field-label mb-2 block">
            Source publisher <span className="text-muted/60">(optional)</span>
          </label>
          <input
            id="resource-publisher"
            name="sourcePublisher"
            type="text"
            maxLength={160}
            defaultValue={resource?.sourcePublisher ?? ""}
            placeholder="University, board or site that published it"
            className="field"
          />
        </div>
        <div>
          <label htmlFor="resource-source-institution" className="field-label mb-2 block">
            Source institution <span className="text-muted/60">(optional)</span>
          </label>
          <input
            id="resource-source-institution"
            name="sourceInstitution"
            type="text"
            maxLength={160}
            defaultValue={resource?.sourceInstitution ?? ""}
            placeholder="Department, college, or board (e.g. IPU, CBSE, MIT)"
            className="field"
          />
        </div>
        <div>
          <label htmlFor="resource-source-author" className="field-label mb-2 block">
            Source author <span className="text-muted/60">(optional)</span>
          </label>
          <input
            id="resource-source-author"
            name="sourceAuthor"
            type="text"
            maxLength={160}
            defaultValue={resource?.sourceAuthor ?? ""}
            placeholder="Person or department credited by the source"
            className="field"
          />
        </div>
        <div>
          <label htmlFor="resource-licence" className="field-label mb-2 block">
            Licence <span className="text-muted/60">(optional)</span>
          </label>
          <input
            id="resource-licence"
            name="licence"
            type="text"
            maxLength={160}
            defaultValue={resource?.licence ?? ""}
            placeholder="CC BY 4.0, public domain, all rights reserved"
            className="field"
          />
        </div>
        <div>
          <label htmlFor="resource-copyright-status" className="field-label mb-2 block">
            Copyright status
          </label>
          <select
            id="resource-copyright-status"
            name="copyrightStatus"
            defaultValue={resource?.copyrightStatus ?? "unknown"}
            className="field"
          >
            {COPYRIGHT_STATUSES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="resource-verification" className="field-label mb-2 block">
            Verification status
          </label>
          <select
            id="resource-verification"
            name="verificationStatus"
            defaultValue={resource?.verificationStatus ?? "pending"}
            className="field"
          >
            {VERIFICATION_STATUSES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="resource-verified-at" className="field-label mb-2 block">
            Last verified <span className="text-muted/60">(optional)</span>
          </label>
          <input
            id="resource-verified-at"
            name="lastVerifiedAt"
            type="date"
            defaultValue={resource?.lastVerifiedAt ?? ""}
            className="field"
          />
        </div>
        <div>
          <label htmlFor="resource-next-review" className="field-label mb-2 block">
            Next review <span className="text-muted/60">(optional)</span>
          </label>
          <input
            id="resource-next-review"
            name="nextReviewAt"
            type="date"
            defaultValue={resource?.nextReviewAt ?? ""}
            className="field"
          />
        </div>
        <div>
          <label htmlFor="resource-link-status" className="field-label mb-2 block">
            Link status
          </label>
          <select
            id="resource-link-status"
            name="linkStatus"
            defaultValue={resource?.linkStatus ?? "unknown"}
            className="field"
          >
            {LINK_STATUSES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="resource-link-checked" className="field-label mb-2 block">
            Link checked <span className="text-muted/60">(optional)</span>
          </label>
          <input
            id="resource-link-checked"
            name="linkCheckedAt"
            type="date"
            defaultValue={resource?.linkCheckedAt ?? ""}
            className="field"
          />
        </div>
      </div>
    </fieldset>
  );
}
