import type { Metadata } from "next";
import { ExamsPageView } from "@/components/exams-page-view";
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
    "BCA semester 3 and CBSE Class 12 and Class 10 exam dates, with the official date sheets. The schedule follows the course you picked.",
  path: "/exams",
});

export const dynamic = "force-dynamic";

export default async function ExamsPage() {
  const { sessions, documents } = await getExamData();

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
    </>
  );
}
