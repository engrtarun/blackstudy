/**
 * Auth generation marker for client cache keys.
 *
 * The server bumps the `bs_auth_gen` cookie whenever a session is created or
 * revoked (see `bumpAuthGeneration` in `src/lib/auth.ts`). Caching
 * `/api/auth/me` under a key that includes this value makes login, logout and
 * account switches invalidate cached auth state automatically — without the
 * client needing to know which server action just ran.
 *
 * Deliberately NOT HttpOnly: the browser must read it to compose cache keys.
 * It carries no secret, only a monotonic timestamp.
 */

export const AUTH_GEN_COOKIE = "bs_auth_gen";

/** Current auth generation for cache keys; "" when signed out or on the server. */
export function authGeneration(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(
    new RegExp(`(?:^|;\\s*)${AUTH_GEN_COOKIE}=([^;]*)`),
  );
  return match?.[1] ?? "";
}
