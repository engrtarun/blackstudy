import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/metadata";
import { Class10SubjectPage } from "@/components/cbse/class-10-subject-page";
import { english } from "@/data/cbse-class-10";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Class 10 English (184), CBSE 2026-27",
  description:
    "Class 10 CBSE English Language and Literature syllabus, reading, grammar, writing, prescribed reader, papers with schemes and the exam date.",
  path: "/cbse/class-10/english",
  ogEyebrow: "CBSE · CLASS 10",
  ogCode: "184",
});

export default function Class10EnglishPage() {
  return <Class10SubjectPage subject={english} />;
}
