import { CbseSubjectJsonLd } from "@/components/seo/cbse-subject-json-ld";

export default function ComputerScienceLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CbseSubjectJsonLd slug="computer-science" name="Computer Science" code="083" />
    </>
  );
}
