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
  // Public GIPHY beta key for the article editor's GIF search. NEXT_PUBLIC
  // keys ship inside the browser bundle by design: GIPHY terms require
  // client-side calls (no server proxy). Set in `.env.local` / CI vars.
  NEXT_PUBLIC_GIPHY_API_KEY?: string;
  // Must match the downloader service. Set with `wrangler secret put`.
  DOWNLOAD_SIGNING_SECRET?: string;
  // Optional external media CDN for user article uploads (defaults to D1 storage).
  MEDIA_STORAGE_PROVIDER?: string;
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_UPLOAD_PRESET?: string;
  IMAGEKIT_PRIVATE_KEY?: string;
  IMAGEKIT_URL_ENDPOINT?: string;
  // Optional Google OAuth for "Continue with Google" sign-in.
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  // Optional transactional email transport for Gmail drop alerts.
  // Set one API key; EMAIL_PROVIDER picks a provider when more than one is set.
  EMAIL_PROVIDER?: string;
  RESEND_API_KEY?: string;
  BREVO_API_KEY?: string;
  SENDGRID_API_KEY?: string;
  SMTP2GO_API_KEY?: string;
  EMAIL_FROM?: string;
  // Read-only Cloudflare control-plane access for the /admin/ops console.
  // Token scopes: Account Settings:Read, Pages:Read, Workers Scripts:Read,
  // D1:Read, R2:Read, KV:Read, Analytics:Read, Zone:Read, Cache Purge:Purge.
  // The token is a Worker secret (`wrangler secret put CLOUDFLARE_API_TOKEN`).
  CLOUDFLARE_API_TOKEN?: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_ZONE_ID?: string;
  CLOUDFLARE_PAGES_PROJECT?: string;
  // Public site tag for the Cloudflare Web Analytics beacon. Not a secret: it
  // ships inside the HTML. Empty means the beacon is not rendered.
  CLOUDFLARE_WEB_ANALYTICS_TAG?: string;
  // First-party page-view dataset. Write-only in the Worker; /admin/ops reads
  // it through the Analytics Engine SQL API with CLOUDFLARE_API_TOKEN.
  ANALYTICS_ENGINE?: AnalyticsEngineDataset;
  // GitHub Releases store for feed trailers (/admin/feed video library).
  // Token scopes: Contents: read and write on GITHUB_VIDEO_REPO. Set with
  // `wrangler secret put GITHUB_VIDEO_TOKEN`; never ship it to the browser.
  GITHUB_VIDEO_TOKEN?: string;
  GITHUB_VIDEO_REPO?: string;
  GITHUB_VIDEO_TAG?: string;
}
