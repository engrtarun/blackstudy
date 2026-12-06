import { CbseSubjectJsonLd } from "@/components/seo/cbse-subject-json-ld";
import { computerScience } from "@/data/cbse-class-12";

export default function ComputerScienceLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CbseSubjectJsonLd
        slug="computer-science"
        name="Computer Science"
        code="083"
        oneShot={{ ...computerScience.oneShot, uploaded: "2026-03-16" }}
      />
    </>
  );
}
