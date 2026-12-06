import { CbseSubjectJsonLd } from "@/components/seo/cbse-subject-json-ld";
import { maths } from "@/data/cbse-class-12";

export default function MathsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CbseSubjectJsonLd
        slug="maths"
        name="Mathematics"
        code="041"
        oneShot={{ ...maths.oneShot, uploaded: "2026-03-08" }}
      />
    </>
  );
}
