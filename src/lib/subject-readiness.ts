import type { Subject } from "@/db/schema";

export type IndexingStatus =
  | "indexable"
  | "noindex"
  | "temporarily_unavailable"
  | "not_eligible";

export interface ReadinessCheckItem {
  key: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface SubjectReadinessResult {
  score: number;
  maxScore: number;
  eligibleForIndex: boolean;
  recommendedStatus: IndexingStatus;
  checks: ReadinessCheckItem[];
}

/**
 * Automatic indexability gate (#4 Smart Indexability Control).
 * Evaluates whether a subject page gives a student and search engine genuine academic utility.
 * Admins may always override manually via `subjects.indexingStatus`.
 */
export function evaluateSubjectReadiness(input: {
  subject: Pick<
    Subject,
    "name" | "code" | "programme" | "university" | "semester" | "description" | "syllabusUrl"
  >;
  publishedResourceCount: number;
  verifiedResourceCount: number;
  syllabusUnitCount: number;
}): SubjectReadinessResult {
  const { subject, publishedResourceCount, verifiedResourceCount, syllabusUnitCount } = input;
  const cleanTitle = subject.name.trim();
  const cleanDesc = subject.description.trim();

  const checks: ReadinessCheckItem[] = [
    {
      key: "title",
      label: "Meaningful subject title & code",
      passed: cleanTitle.length >= 4 && subject.code.trim().length >= 2,
      detail: `${cleanTitle} (${subject.code})`,
    },
    {
      key: "description",
      label: "Substantive description (40+ chars)",
      passed: cleanDesc.length >= 40,
      detail: `${cleanDesc.length} chars`,
    },
    {
      key: "academicContext",
      label: "Academic context (programme + semester + university)",
      passed:
        Boolean(subject.programme.trim()) &&
        subject.semester >= 1 &&
        Boolean(subject.university?.trim()),
      detail: `${subject.programme} · Sem ${subject.semester}${subject.university ? ` · ${subject.university}` : " (university missing)"}`,
    },
    {
      key: "resources",
      label: "At least one published study resource",
      passed: publishedResourceCount >= 1,
      detail: `${publishedResourceCount} published resource${publishedResourceCount === 1 ? "" : "s"}`,
    },
    {
      key: "syllabusOrVerified",
      label: "Syllabus URL, mapped units, or verified source",
      passed:
        Boolean(subject.syllabusUrl?.trim()) ||
        syllabusUnitCount > 0 ||
        verifiedResourceCount > 0,
      detail: `${syllabusUnitCount} units · ${verifiedResourceCount} verified items`,
    },
  ];

  const score = checks.filter((c) => c.passed).length;
  const eligibleForIndex =
    checks[0].passed && checks[1].passed && checks[3].passed;

  return {
    score,
    maxScore: checks.length,
    eligibleForIndex,
    recommendedStatus: eligibleForIndex ? "indexable" : "not_eligible",
    checks,
  };
}
