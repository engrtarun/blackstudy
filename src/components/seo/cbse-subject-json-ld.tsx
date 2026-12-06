import { JsonLd } from "@/components/seo/json-ld";
import {
  breadcrumbJsonLd,
  curatedSubjectJsonLd,
  jsonLdGraph,
  webPageJsonLd,
} from "@/lib/seo/json-ld";

/**
 * Structured data for a curated CBSE page. Kept as a layout component so the
 * seven long-form pages do not each duplicate the same graph.
 */
export function CbseSubjectJsonLd({
  slug,
  name,
  code,
  classLevel = "12",
}: {
  slug: string;
  name: string;
  code: string;
  classLevel?: "12" | "10";
}) {
  const level = classLevel === "10" ? "10" : "12";
  const path = `/cbse/class-${level}/${slug}`;
  const courseName = `Class ${level} CBSE`;
  const lastReviewed = level === "10" ? "2026-12-06" : "2026-12-05";
  const description = `${name} (${code}) for CBSE Class ${level}: syllabus, notes, videos, previous-year papers with marking schemes and the exam date.`;

  return (
    <JsonLd
      data={jsonLdGraph([
        webPageJsonLd({
          name: `Class ${level} ${name} (${code})`,
          description,
          path,
          lastModified: lastReviewed,
          about: name,
        }),
        curatedSubjectJsonLd({
          slug,
          name,
          code,
          description,
          lastReviewed,
          classLevel: level,
        }),
        breadcrumbJsonLd([
          { name: "BlackStudy", path: "/" },
          { name: "Courses", path: "/courses" },
          { name: courseName, path: `/courses/class-${level}-cbse` },
          { name: `${name} (${code})`, path },
        ]),
      ])}
    />
  );
}
