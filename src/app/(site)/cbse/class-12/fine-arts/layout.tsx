import { CbseSubjectJsonLd } from "@/components/seo/cbse-subject-json-ld";
import { fineArts } from "@/data/cbse-class-12";

export default function FineArtsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CbseSubjectJsonLd
        slug="fine-arts"
        name="Fine Arts"
        code="049–052"
        oneShot={{ ...fineArts.oneShot, uploaded: "2026-02-24" }}
      />
    </>
  );
}
