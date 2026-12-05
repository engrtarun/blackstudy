// Extra bindings that are not declared in wrangler.jsonc. `wrangler types`
// generates the DB/ASSETS/WORKER_SELF_REFERENCE entries; this file only adds
// the secrets and vars supplied through `.dev.vars` and `wrangler secret put`.
interface CloudflareEnv {
  ADMIN_PASSWORD?: string;
  ADMIN_SESSION_SECRET?: string;
  RATE_LIMIT_SALT?: string;
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_SITE_KEY?: string;
  NEXT_PUBLIC_SITE_URL?: string;
  // Must match the downloader service. Set with `wrangler secret put`.
  DOWNLOAD_SIGNING_SECRET?: string;
}
