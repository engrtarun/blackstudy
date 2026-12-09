import type { Metadata } from "next";
import { ExamsPageView } from "@/components/exams-page-view";
import { SubjectFocusScroller } from "@/components/subject-focus-scroller";
import { JsonLd } from "@/components/seo/json-ld";
import { getExamData } from "@/db/site-queries";
import {
  breadcrumbJsonLd,
  collectionPageJsonLd,
  jsonLdGraph,
  webPageJsonLd,
} from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Exam dates",
  description:
    "BCA semester 3 and CBSE Class 12 and Class 10 exam dates, with the official date sheets. The BCA tab also carries the DBMS question paper and model answer key.",
  path: "/exams",
});

export const dynamic = "force-dynamic";

export default async function ExamsPage() {
  const { sessions, documents } = await getExamData();
  const shortNames = [...new Set(sessions.flatMap((session) => session.papers.map((paper) => paper.subject)))]
    .filter((name) => name.length <= 16);
  const stride = Math.max(1, Math.ceil(shortNames.length / 10));
  const scrollerNames = shortNames.filter((_, index) => index % stride === 0).slice(0, 10);

  const jsonLd = jsonLdGraph([
    webPageJsonLd({
      name: "Exam dates",
      description:
        "Exam schedules with official date sheets for BCA, CBSE Class 12 and Class 10, in IST.",
      path: "/exams",
      about: "Exam schedules",
    }),
    collectionPageJsonLd({
      name: "Exam dates and date sheets",
      description:
        "Official date sheets mirrored from the university or board, with the study material for each paper.",
      path: "/exams",
      about: "Examinations",
      items: [
        ...sessions.map((item) => ({
          name: item.label,
          path: `/exams?session=${encodeURIComponent(item.id)}`,
          description: `${item.papers.length} papers, ${item.timeZone}`,
        })),
        ...documents.map((item) => ({
          name: item.title,
          path: item.href,
          description: item.source,
        })),
      ],
    }),
    breadcrumbJsonLd([
      { name: "BlackStudy", path: "/" },
      { name: "Exams", path: "/exams" },
    ]),
  ]);

  return (
    <>
      <JsonLd data={jsonLd} />
      <ExamsPageView sessions={sessions} documents={documents} />
      <section
        aria-labelledby="exam-subject-index"
        className="border-t border-line px-5 py-6 md:px-10 md:py-8"
      >
        <h2 id="exam-subject-index" className="sr-only">
          Browse exam subjects
        </h2>
        <SubjectFocusScroller names={scrollerNames} className="-mx-5 md:-mx-10" />
      </section>
    </>
  );
}
