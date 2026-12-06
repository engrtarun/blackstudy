import { SiteFrame } from "@/components/site-frame";

export function SiteShell({ children }: { children: React.ReactNode }) {
  return <SiteFrame>{children}</SiteFrame>;
}
