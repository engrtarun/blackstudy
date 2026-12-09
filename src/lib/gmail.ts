/**
 * Gmail ignores dots in the local part and everything after a `+` tag, so
 * `john.doe+notes@gmail.com` and `johndoe@gmail.com` are the same mailbox.
 * Other domains are left alone: dots and plus tags are meaningful there.
 */
export function gmailCanonicalLocal(email: string | null | undefined): string | null {
  if (!email) return null;
  const normalized = email.trim().toLowerCase();
  const suffix = "@gmail.com";
  if (!normalized.endsWith(suffix)) return null;
  const local = normalized.slice(0, -suffix.length);
  const plus = local.indexOf("+");
  const base = plus === -1 ? local : local.slice(0, plus);
  const key = base.replace(/\./g, "");
  return key || null;
}
