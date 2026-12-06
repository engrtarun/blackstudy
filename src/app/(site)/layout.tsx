import { JsonLd } from "@/components/seo/json-ld";
import { SiteShell } from "@/components/site-shell";
import { jsonLdGraph, organizationJsonLd, websiteJsonLd } from "@/lib/seo/json-ld";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd data={jsonLdGraph([websiteJsonLd(), organizationJsonLd()])} />
      <SiteShell>{children}</SiteShell>
    </>
  );
}
