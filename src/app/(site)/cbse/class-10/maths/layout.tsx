import { CbseSubjectJsonLd } from "@/components/seo/cbse-subject-json-ld";

export default function MathsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CbseSubjectJsonLd
        slug="maths"
        name="Mathematics"
        code="041"
        classLevel="10"
      />
    </>
  );
}
