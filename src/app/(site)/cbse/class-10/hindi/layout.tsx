import { CbseSubjectJsonLd } from "@/components/seo/cbse-subject-json-ld";

export default function HindiLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CbseSubjectJsonLd slug="hindi" name="Hindi" code="052" classLevel="10" />
    </>
  );
}
