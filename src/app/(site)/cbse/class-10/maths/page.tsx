import type { Metadata } from "next";
import { Class10SubjectPage } from "@/components/cbse/class-10-subject-page";
import { maths } from "@/data/cbse-class-10";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Class 10 Mathematics (041), CBSE 2026-27",
  description:
    "Class 10 CBSE Maths syllabus, unit weightage, study plan, NCERT books, previous-year papers with marking schemes and the exam date.",
  alternates: { canonical: "/cbse/class-10/maths" },
};

export default function Class10MathsPage() {
  return <Class10SubjectPage subject={maths} />;
}
