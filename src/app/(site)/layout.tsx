import { cookies } from "next/headers";
import { JsonLd } from "@/components/seo/json-ld";
import { CourseSelectionProvider } from "@/components/course-selection-provider";
import { ExamsFunnelGate } from "@/components/exams-funnel-gate";
import { SiteShell } from "@/components/site-shell";
import {
  COURSE_SELECTION_COOKIE,
  parseCourseId,
} from "@/lib/course-selection-cookie";
import { jsonLdGraph, organizationJsonLd, websiteJsonLd } from "@/lib/seo/json-ld";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const initialCourse = parseCourseId(cookieStore.get(COURSE_SELECTION_COOKIE)?.value);

  return (
    <>
      <JsonLd data={jsonLdGraph([websiteJsonLd(), organizationJsonLd()])} />
      <CourseSelectionProvider initialCourse={initialCourse}>
        <ExamsFunnelGate />
        <SiteShell>{children}</SiteShell>
      </CourseSelectionProvider>
    </>
  );
}
