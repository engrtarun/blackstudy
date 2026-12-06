import { CbseSubjectJsonLd } from "@/components/seo/cbse-subject-json-ld";

export default function EnglishLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CbseSubjectJsonLd slug="english" name="English Core" code="301" />
    </>
  );
}
