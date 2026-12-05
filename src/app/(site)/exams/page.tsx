import type { Metadata } from "next";
import { ExamsPageView } from "@/components/exams-page-view";
import { getExamData } from "@/db/site-queries";

export const metadata: Metadata = {
  title: "Exam dates",
  description:
    "BCA semester 3 and CBSE Class 12 exam dates, with the official date sheets. The schedule follows the course you picked.",
};

export const dynamic = "force-dynamic";

export default async function ExamsPage() {
  const { sessions, documents } = await getExamData();
  const session = sessions[0];
  const document = documents[0];

  return <ExamsPageView session={session} document={document} />;
}
