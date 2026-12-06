import { CbseSubjectJsonLd } from "@/components/seo/cbse-subject-json-ld";
import { chemistry } from "@/data/cbse-class-12";

export default function ChemistryLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CbseSubjectJsonLd
        slug="chemistry"
        name="Chemistry"
        code="043"
        oneShot={{ ...chemistry.oneShot, uploaded: "2026-02-27" }}
      />
    </>
  );
}
