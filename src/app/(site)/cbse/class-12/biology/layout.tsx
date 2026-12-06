import { CbseSubjectJsonLd } from "@/components/seo/cbse-subject-json-ld";

export default function BiologyLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CbseSubjectJsonLd slug="biology" name="Biology" code="044" />
    </>
  );
}
