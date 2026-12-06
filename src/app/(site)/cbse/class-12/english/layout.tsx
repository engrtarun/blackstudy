import { CbseSubjectJsonLd } from "@/components/seo/cbse-subject-json-ld";
import { english } from "@/data/cbse-class-12";

export default function EnglishLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CbseSubjectJsonLd
        slug="english"
        name="English Core"
        code="301"
        oneShot={{ ...english.oneShot, uploaded: "2026-03-11" }}
      />
    </>
  );
}
