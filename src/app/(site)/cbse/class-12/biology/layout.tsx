import { CbseSubjectJsonLd } from "@/components/seo/cbse-subject-json-ld";
import { biology } from "@/data/cbse-class-12";

export default function BiologyLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CbseSubjectJsonLd
        slug="biology"
        name="Biology"
        code="044"
        oneShot={{ ...biology.oneShot, uploaded: "2026-03-25" }}
      />
    </>
  );
}
