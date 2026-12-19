import { cookies } from "next/headers";
import Script from "next/script";
import { getEnv } from "@/db";
import { JsonLd } from "@/components/seo/json-ld";
import { CourseSelectionProvider } from "@/components/course-selection-provider";
import { ExamsFunnelGate } from "@/components/exams-funnel-gate";
import { SiteShell } from "@/components/site-shell";
import { ServiceWorkerRegister } from "@/components/sw-register";
import { DiaryAutoLockWatcher } from "@/components/diary/diary-lock-watcher";
import { FeedLoader } from "@/components/feed/feed-loader";
import { GoogleOneTap } from "@/components/auth/google-one-tap";
import { getCurrentUser } from "@/lib/auth";
import { getGoogleOAuthConfig } from "@/lib/google-oauth";
import {
  COURSE_SELECTION_COOKIE,
  parseCourseId,
} from "@/lib/course-selection-cookie";
import { jsonLdGraph, organizationJsonLd, websiteJsonLd } from "@/lib/seo/json-ld";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [cookieStore, env, user, googleConfig] = await Promise.all([
    cookies(),
    getEnv(),
    getCurrentUser(),
    getGoogleOAuthConfig(),
  ]);
  const initialCourse = parseCourseId(cookieStore.get(COURSE_SELECTION_COOKIE)?.value);
  // Public pages only: the admin area and API routes stay unmeasured. An empty
  // tag renders nothing, so local dev and a bare deploy ship no beacon.
  const analyticsTag = env.CLOUDFLARE_WEB_ANALYTICS_TAG?.trim() || "";
  const googleClientId = !user && googleConfig.enabled ? googleConfig.clientId : "";

  return (
    <>
      <JsonLd data={jsonLdGraph([websiteJsonLd(), organizationJsonLd()])} />
      <ServiceWorkerRegister />
      <DiaryAutoLockWatcher />
      <FeedLoader />
      {googleClientId ? <GoogleOneTap clientId={googleClientId} /> : null}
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
