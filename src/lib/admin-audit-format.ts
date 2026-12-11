/**
 * Pure formatting rules for the admin audit ledger. Kept free of `server-only`
 * imports so unit tests can exercise redaction and labels without a database.
 */

export const ADMIN_AUDIT_ACTION_LABELS: Record<string, string> = {
  "diary.view": "Diary opened",
  "diary.export": "Diary exported",
  "diary.entry.delete": "Diary page deleted",
  "user.export": "User profile exported",
  "user.sessions.revoke": "All devices signed out",
  "user.creator_tokens.revoke": "Creator tokens revoked",
  "user.password_reset.send": "Password reset emailed",
  "user.diary_ai.disable": "Diary AI forced off",
  "user.role.member": "Role set to member",
  "user.role.trusted": "Role set to trusted",
  "user.role.banned": "User banned",
  "user.badge.blue.grant": "Blue tick granted",
  "user.badge.blue.revoke": "Blue tick removed",
  "user.badge.yellow.grant": "Yellow tick granted",
  "user.badge.yellow.revoke": "Yellow tick removed",
  "user.avatar.clear": "Avatar cleared",
  "user.bio.clear": "Bio cleared",
  "user.website.clear": "Website cleared",
  "user.followers.clear": "Follower offset reset",
  "ops.sessions.prune": "Expired sessions pruned",
  "ops.challenges.prune": "Expired challenges pruned",
  "ops.rate_limits.prune": "Rate-limit windows pruned",
  "ops.search_queries.prune": "Search log pruned",
  "ops.revalidate": "Public pages revalidated",
  "audit.prune": "Audit ledger pruned",
  "audit.export": "Audit ledger exported",
  "cloudflare.token.test": "Cloudflare token tested",
  "cloudflare.cache.purge": "Cloudflare cache purged",
  "cloudflare.pages.retry": "Pages deployment retried",
  "cloudflare.pages.rollback": "Pages deployment rolled back",
  "analytics.source.change": "Traffic source changed",
  "integration.create": "Integration added",
  "integration.update": "Integration updated",
  "integration.delete": "Integration removed",
  "integration.enable": "Integration enabled",
  "integration.disable": "Integration disabled",
  "integration.check": "Integration checked",
  "user.ban": "User banned",
  "user.unban": "User restored",
  "user.delete": "User deleted",
};

export function auditActionLabel(action: string): string {
  return ADMIN_AUDIT_ACTION_LABELS[action] ?? action.replace(/[._]/g, " ");
}

const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

/** Reasons are shown in the ledger and stored as plain text; cap and flatten. */
export function cleanAuditReason(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value
    .replace(CONTROL_CHARACTERS, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
  return cleaned.length >= 2 ? cleaned : null;
}

const FORBIDDEN_METADATA_KEYS = /password|token|secret|cookie|authorization|body|content/i;

function scrubMetadata(value: unknown, depth = 0): unknown {
  if (depth > 3) return "[truncated]";
  if (value === null || typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "string") return value.slice(0, 160);
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => scrubMetadata(item, depth + 1));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_METADATA_KEYS.test(key)) {
        out[key] = "[redacted]";
      } else {
        out[key] = scrubMetadata(item, depth + 1);
      }
    }
    return out;
  }
  return null;
}

/**
 * Bound the JSON blob so a careless caller cannot turn the ledger into a second
 * copy of user content. Sensitive keys are redacted, not trusted to callers.
 */
export function serializeAuditMetadata(metadata: Record<string, unknown> | undefined): string {
  if (!metadata) return "{}";
  try {
    const json = JSON.stringify(scrubMetadata(metadata));
    return json.length <= 4000 ? json : json.slice(0, 3997) + "...";
  } catch {
    return "{}";
  }
}

/** Show enough of a salted IP hash to correlate events, never the whole value. */
export function maskIpHash(value: string | null | undefined): string | null {
  if (!value || value.length < 12) return null;
  return `${value.slice(0, 8)}…`;
}
