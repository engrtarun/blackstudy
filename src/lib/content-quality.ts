import type { Resource } from "@/db/schema";

export interface QualityCheckPoint {
  key: string;
  label: string;
  passed: boolean;
}

export interface ResourceQualityScore {
  passedCount: number;
  total: 7;
  scorePct: number;
  grade: "Verified-ready" | "Needs enrichment" | "Thin";
  checks: QualityCheckPoint[];
}

/**
 * 7-point Content Quality Gate (#31) shown on admin edit/review screens to surface
 * provenance, syllabus mapping, and reachability completeness at a glance.
 */
export function evaluateResourceQuality(resource: Resource): ResourceQualityScore {
  const checks: QualityCheckPoint[] = [
    {
      key: "titleClarity",
      label: "Descriptive title (12+ chars)",
      passed: resource.title.trim().length >= 12,
    },
    {
      key: "descriptionSubstantive",
      label: "Substantive description (45+ chars)",
      passed: resource.description.trim().length >= 45,
    },
    {
      key: "academicContext",
      label: "University or exam context recorded",
      passed: Boolean(resource.university?.trim() || resource.examType?.trim()),
    },
    {
      key: "syllabusLinked",
      label: "Chapter, topic, or syllabus unit linked",
      passed: Boolean(
        resource.syllabusUnitId || resource.chapter?.trim() || resource.topic?.trim(),
      ),
    },
    {
      key: "provenanceComplete",
      label: "Source publisher, institution, or author recorded",
      passed: Boolean(
        resource.sourcePublisher?.trim() ||
          resource.sourceInstitution?.trim() ||
          resource.sourceAuthor?.trim(),
      ),
    },
    {
      key: "sourceReachable",
      label: "Link checked and working / YouTube attached",
      passed:
        resource.linkStatus === "working" ||
        resource.linkStatus === "redirected" ||
        Boolean(resource.youtubeId?.trim()),
    },
    {
      key: "copyrightCleared",
      label: "Licence or copyright status set",
      passed:
        Boolean(resource.licence?.trim()) ||
        (Boolean(resource.copyrightStatus) && resource.copyrightStatus !== "unknown"),
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const scorePct = Math.round((passedCount / 7) * 100);
  const grade =
    passedCount >= 6 ? "Verified-ready" : passedCount >= 4 ? "Needs enrichment" : "Thin";

  return {
    passedCount,
    total: 7,
    scorePct,
    grade,
    checks,
  };
}
