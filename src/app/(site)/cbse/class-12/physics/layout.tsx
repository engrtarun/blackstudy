import { CbseSubjectJsonLd } from "@/components/seo/cbse-subject-json-ld";
import { physics } from "@/data/cbse-class-12";

export default function PhysicsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CbseSubjectJsonLd
        slug="physics"
        name="Physics"
        code="042"
        oneShot={{ ...physics.oneShot, uploaded: "2026-02-12" }}
      />
    </>
  );
}
