import type { Metadata } from "next";
import { Class10SubjectPage } from "@/components/cbse/class-10-subject-page";
import { english } from "@/data/cbse-class-10";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Class 10 English (184), CBSE 2026-27",
  description:
    "Class 10 CBSE English Language and Literature syllabus, reading, grammar, writing, prescribed reader, papers with schemes and the exam date.",
  alternates: { canonical: "/cbse/class-10/english" },
};

export default function Class10EnglishPage() {
  return <Class10SubjectPage subject={english} />;
}
