import { JsonLd } from "@/components/seo/json-ld";
import {
  breadcrumbJsonLd,
  courseJsonLd,
  curatedSubjectJsonLd,
  jsonLdGraph,
  videoObjectJsonLd,
  webPageJsonLd,
} from "@/lib/seo/json-ld";

export interface CbseOneShotVideo {
  title: string;
  youtubeId: string;
  uploaded?: string;
  href?: string;
  channel?: string;
}

/**
 * Structured data for a curated CBSE page. Kept as a layout component so the
 * long-form pages share one clean WebPage + Course + LearningResource + Breadcrumb graph.
 */
export function CbseSubjectJsonLd({
  slug,
  name,
  code,
  classLevel = "12",
  oneShot,
}: {
  slug: string;
  name: string;
  code: string;
  classLevel?: "12" | "10";
  oneShot?: CbseOneShotVideo;
}) {
  const level = classLevel === "10" ? "10" : "12";
  const path = `/cbse/class-${level}/${slug}`;
  const courseName = `Class ${level} CBSE`;
  const lastReviewed = level === "10" ? "2026-12-06" : "2026-12-05";
  const description = `${name} (${code}) for CBSE Class ${level}: syllabus, notes, videos, previous-year papers with marking schemes and the exam date.`;

  const nodes = [
    webPageJsonLd({
      name: `Class ${level} ${name} (${code})`,
      description,
      path,
      lastModified: lastReviewed,
      about: name,
    }),
    courseJsonLd({
      name: `CBSE Class ${level} ${name}`,
      description,
      path,
      courseCode: code,
      providerName: "Central Board of Secondary Education (CBSE)",
      educationalLevel: `Class ${level}`,
      lastModified: lastReviewed,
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
  ];

  if (oneShot?.youtubeId) {
    nodes.push(
      videoObjectJsonLd({
        name: oneShot.title,
        description: `One-shot revision video for CBSE Class ${level} ${name} (${code}).`,
        thumbnailUrl: `https://i.ytimg.com/vi/${oneShot.youtubeId}/hqdefault.jpg`,
        uploadDate: oneShot.uploaded ?? lastReviewed,
        path,
        contentUrl: oneShot.href ?? `https://www.youtube.com/watch?v=${oneShot.youtubeId}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${oneShot.youtubeId}`,
        publisherName: oneShot.channel ?? null,
      }),
    );
  }

  return <JsonLd data={jsonLdGraph(nodes)} />;
}
