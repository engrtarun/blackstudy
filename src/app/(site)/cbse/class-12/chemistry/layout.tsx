import { CbseSubjectJsonLd } from "@/components/seo/cbse-subject-json-ld";

export default function ChemistryLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CbseSubjectJsonLd slug="chemistry" name="Chemistry" code="043" />
    </>
  );
}
