import { cookies } from "next/headers";
import Script from "next/script";
import { getEnv } from "@/db";
import { JsonLd } from "@/components/seo/json-ld";
import { CourseSelectionProvider } from "@/components/course-selection-provider";
import { ExamsFunnelGate } from "@/components/exams-funnel-gate";
import { SiteShell } from "@/components/site-shell";
import { ServiceWorkerRegister } from "@/components/sw-register";
import { DiaryAutoLockWatcher } from "@/components/diary/diary-lock-watcher";
import {
  COURSE_SELECTION_COOKIE,
  parseCourseId,
} from "@/lib/course-selection-cookie";
import { jsonLdGraph, organizationJsonLd, websiteJsonLd } from "@/lib/seo/json-ld";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const initialCourse = parseCourseId(cookieStore.get(COURSE_SELECTION_COOKIE)?.value);
  const env = await getEnv();
  // Public pages only: the admin area and API routes stay unmeasured. An empty
  // tag renders nothing, so local dev and a bare deploy ship no beacon.
  const analyticsTag = env.CLOUDFLARE_WEB_ANALYTICS_TAG?.trim() || "";

  return (
    <>
      <JsonLd data={jsonLdGraph([websiteJsonLd(), organizationJsonLd()])} />
      <ServiceWorkerRegister />
      <DiaryAutoLockWatcher />
      <CourseSelectionProvider initialCourse={initialCourse}>
        <ExamsFunnelGate />
        <SiteShell>{children}</SiteShell>
      </CourseSelectionProvider>
      {analyticsTag ? (
        <Script
          id="cf-web-analytics"
          strategy="afterInteractive"
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon={JSON.stringify({ token: analyticsTag, spa: true })}
        />
      ) : null}
    </>
  );
}
