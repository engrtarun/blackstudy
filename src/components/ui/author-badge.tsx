import { VerifiedBadge } from "@/components/ui/verified-badge";
import { YellowVerifiedBadge } from "@/components/ui/yellow-verified-badge";

type BadgeSize = "xs" | "sm" | "md" | "lg";

/**
 * Badge shown next to a username anywhere on the site.
 *
 * Accepts both the boolean flags used by comment/profile data and the
 * 0/1 integers returned by user-table selects, so call sites do not need
 * to normalise. Blue (admin-granted Verified) takes priority over yellow;
 * yellow only shows when the account has no blue tick.
 */
export function AuthorBadge({
  verified,
  yellow,
  size = "xs",
}: {
  verified?: boolean | number | null;
  yellow?: boolean | number | null;
  size?: BadgeSize;
}) {
  if (verified) return <VerifiedBadge size={size} />;
  if (yellow) return <YellowVerifiedBadge size={size} />;
  return null;
}
