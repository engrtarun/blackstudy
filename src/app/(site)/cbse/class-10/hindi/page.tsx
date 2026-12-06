import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/metadata";
import { Class10SubjectPage } from "@/components/cbse/class-10-subject-page";
import { hindi } from "@/data/cbse-class-10";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Class 10 Hindi A (052), CBSE 2026-27",
  description:
    "Class 10 CBSE Hindi Course A syllabus, prose and poetry, grammar, writing tasks, NCERT books, previous-year papers and the exam date.",
  path: "/cbse/class-10/hindi",
  ogEyebrow: "CBSE · CLASS 10",
  ogCode: "052",
});

export default function Class10HindiPage() {
  return <Class10SubjectPage subject={hindi} />;
}
