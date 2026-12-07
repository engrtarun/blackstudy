/**
 * The isolated Developer / Reference / API portal runs its own dark-carbon and
 * orange palette under `.portal-universe`, so anything tied to the BlackStudy
 * lime theme must opt out there. Shared by `SiteFrame` (which swaps in
 * `PortalShell`) and `TopProgress` (which stays hidden on portal routes).
 *
 * Keep this list in step with the `isPortal` check in `site-frame.tsx`.
 */
const PORTAL_PREFIXES = ["/developer", "/devloper", "/docs", "/api-docs"];

export function isPortalPath(pathname: string): boolean {
  return PORTAL_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
