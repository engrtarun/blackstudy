import { CbseSubjectJsonLd } from "@/components/seo/cbse-subject-json-ld";

export default function PhysicsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CbseSubjectJsonLd slug="physics" name="Physics" code="042" />
    </>
  );
}
